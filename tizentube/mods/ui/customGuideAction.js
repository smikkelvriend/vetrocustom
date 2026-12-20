import { configChangeEmitter, configRead, configWrite } from "../config.js";
import getCommandExecutor from "./customCommandExecution.js";
import { GuideEntryRenderer } from "./ytUI.js";
import { guideEntryKey, hiddenByNewDesign } from "../utils/guideEntry.js";
import { t } from "../translations/t.js";

const origParse = JSON.parse;
JSON.parse = function () {
    const r = origParse.apply(this, arguments);
    // This hook wraps every JSON.parse in the page. Anything that is not a guide
    // response has to return immediately: this used to call configRead on every blob.
    if (!r || typeof r !== 'object' || !Array.isArray(r.items)) return r;
    let guideSection = null;
    for (let i = 0; i < r.items.length; i++) {
        if (r.items[i]?.guideSectionRenderer) {
            guideSection = r.items[i].guideSectionRenderer;
            break;
        }
    }
    if (!guideSection || !Array.isArray(guideSection.items)) return r;
    if (!configRead('enableShorts')) {
        guideSection.items = guideSection.items.filter(item =>
            item.guideEntryRenderer?.navigationEndpoint?.reelWatchEndpoint?.watchEndpointSource !== 'REEL_WATCH_ENDPOINT_SOURCE_SHORTS_PIVOT_BAR');
    }
    const order = configRead('sidebarContentsOrder');
    if (guideSection && Array.isArray(order)) {
        let orderChanged = false;
        for (const item of guideSection.items) {
            // Not every guide item is a guideEntryRenderer: a throw here would fail
            // the caller's JSON.parse and lose the whole guide response.
            const itemOrder = guideEntryKey(item.guideEntryRenderer);
            if (itemOrder && !order.some(orderItem =>
                (typeof orderItem === 'object' ? orderItem.browseId : orderItem) === itemOrder)) {
                order.push(itemOrder);
                orderChanged = true;
            }
        }
        if (orderChanged) configWrite('sidebarContentsOrder', order);
    }
    if (configRead('sidebarContentsOrder')?.length === 0) {
       // Add all of the items in the sidebar to the sidebarContentsOrder
        if (r?.items && Array.isArray(r.items) && r.items[0]?.guideSectionRenderer) {
            const order = [];
            for (const item of r.items[0].guideSectionRenderer.items) {
                const key = guideEntryKey(item.guideEntryRenderer);
                if (key) order.push(key);
            }
            configWrite('sidebarContentsOrder', order);
        }
    } else {
        // Reorder the items based on the sidebarContentsOrder config key

        if (r?.items && Array.isArray(r.items) && r.items[0]?.guideSectionRenderer) {
            const order = configRead('sidebarContentsOrder');
            const items = r.items[0].guideSectionRenderer.items;
            const copiedItems = JSON.parse(JSON.stringify(items));

            for (const orderItem of order) {
                if (typeof orderItem === 'object' && orderItem !== null) {
                    const customItem = GuideEntryRenderer(
                        orderItem.title,
                        {
                            browseEndpoint: {
                                browseId: orderItem.browseId
                            }
                        },
                        'PERSON'
                    );
                    copiedItems.push(customItem);
                }
            }

            const orderedItems = [];
            const placed = new Set();
            for (const orderItem of order) {
                const browseId = typeof orderItem === 'object' ? orderItem.browseId : orderItem;
                const index = copiedItems.findIndex(item => {
                    return guideEntryKey(item.guideEntryRenderer) === browseId;
                });
                if (index !== -1) {
                    orderedItems.push(copiedItems[index]);
                    placed.add(index);
                }
            }
            // Entries the stored order knows nothing about must survive, after the
            // ordered ones. The order is not scoped to a profile: it is learned from
            // whichever profile loads first, and only from entries exposing a
            // browseEndpoint.browseId. A YouTube Kids profile's guide entries don't,
            // so they were neither learned above nor matched here — dropping them
            // emptied the whole left menu on that profile (#643, #648).
            copiedItems.forEach((item, index) => {
                if (!placed.has(index)) orderedItems.push(item);
            });
            r.items[0].guideSectionRenderer.items = orderedItems;
        }
    }

    if (configRead('showSidebarRefresh') && r?.items?.[0]?.guideSectionRenderer && Array.isArray(r.items[0].guideSectionRenderer.items)) {
        // Added after ordering, so it always sits last. It has no browse id, so sorting and hiding ignore it.
        r.items[0].guideSectionRenderer.items.push(GuideEntryRenderer(t('sidebar.refresh'), { customAction: { action: 'REFRESH_HOME' } }, 'REFRESH'));
    }

    const disabledSidebarContents = configRead('disabledSidebarContents');
    const disableChannelsOnSidebar = configRead('disableChannelsOnSidebar');
    const newDesign = configRead('newDesign') !== false;
    if (r?.items && Array.isArray(r.items) && r.items[0]?.guideSectionRenderer) {
        for (let i = 0; i < r.items.length; i++) {
            const section = r.items[i]?.guideSectionRenderer;
            // Other sections (e.g. collapsible ones) have no guideSectionRenderer.
            if (!section || !Array.isArray(section.items)) continue;
            section.originalItems = section.items.slice();
            for (let j = 0; j < section.items.length; j++) {
                const item = section.items[j].guideEntryRenderer;
                if (!item) continue;
                const key = guideEntryKey(item);
                if ((disabledSidebarContents?.length && key && disabledSidebarContents.includes(key))
                    || (newDesign && hiddenByNewDesign(key))
                    || (disableChannelsOnSidebar && item?.thumbnail)) {
                    section.items.splice(j, 1);
                    j--;
                }
            }
        }
    }

    return r;
}

configChangeEmitter.addEventListener('configChange', (e) => {
    if (e.detail.key === 'disabledSidebarContents' || e.detail.key === 'disableChannelsOnSidebar' || e.detail.key === 'sidebarContentsOrder' || e.detail.key === 'newDesign') {
        const commandExecutor = getCommandExecutor();
        if (commandExecutor) {
            commandExecutor.executeFunction(new commandExecutor.commandFunction('reloadGuideAction'));
        }
    }
});