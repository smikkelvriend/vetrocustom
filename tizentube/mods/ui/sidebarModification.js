import { getGuide } from '../utils/innerTubeCalls.js';
import { configRead, configWrite } from '../config.js';
import { buttonItem, overlayPanelItemListRenderer, showModal } from './ytUI.js';
import { t } from '../translations/t.js';
import { guideEntryKey, movedInOrder } from '../utils/guideEntry.js';

function showSetting(settingType, parameters) {
    if (settingType === 'MOVE_GUIDE_BUTTON') {
        const order = configRead('sidebarContentsOrder');

        const browseId = guideEntryKey(parameters.item.guideEntryRenderer);
        const moved = movedInOrder(order, browseId, parameters.direction, parameters.shown);
        if (moved !== order) configWrite('sidebarContentsOrder', moved);

        return showSetting('', true);
    } else if (settingType === 'SHOW_GUIDE_BUTTONS') {
        const title = parameters.item.guideEntryRenderer.formattedTitle.simpleText;

        const buttons = [];
        buttons.push(
            buttonItem(
                {
                    title: t('settings.options.uiSettings.options.sortSidebarContents.moveUp.title'),
                    subtitle: t('settings.options.uiSettings.options.sortSidebarContents.moveUp.subtitle')
                },
                {
                    icon: 'UP_ARROW'
                },
                [
                    {
                        customAction: {
                            action: 'MOVE_GUIDE_BUTTON',
                            parameters: {
                                settingType,
                                direction: 'up',
                                item: parameters.item,
                                shown: parameters.shown
                            }
                        }
                    },
                    {
                        signalAction: {
                            signal: 'POPUP_BACK'
                        }
                    }
                ]
            )
        )

        buttons.push(
            buttonItem(
                {
                    title: t('settings.options.uiSettings.options.sortSidebarContents.moveDown.title'),
                    subtitle: t('settings.options.uiSettings.options.sortSidebarContents.moveDown.subtitle')
                },
                {
                    icon: 'DOWN_ARROW'
                },
                [
                    {
                        customAction: {
                            action: 'MOVE_GUIDE_BUTTON',
                            parameters: {
                                settingType,
                                direction: 'down',
                                item: parameters.item,
                                shown: parameters.shown
                            }
                        }
                    },
                    {
                        signalAction: {
                            signal: 'POPUP_BACK'
                        }
                    }
                ]
            )
        )

        return showModal(
            title,
            overlayPanelItemListRenderer(buttons),
            'tt-move-guide-button-modal'
        );
    }
    getGuide().then(guide => {
        const buttons = [];

        let idx = 0;
        const section = guide?.items?.find((entry) => entry?.guideSectionRenderer)?.guideSectionRenderer;
        const guideItems = section?.originalItems || section?.items || [];
        const shown = guideItems.map((item) => guideEntryKey(item.guideEntryRenderer)).filter(Boolean);
        for (const item of guideItems) {
            if (!item.guideEntryRenderer?.formattedTitle) continue;
            const title = item.guideEntryRenderer.formattedTitle.simpleText;
            const icon = item.guideEntryRenderer.icon?.iconType;
            const browseId = guideEntryKey(item.guideEntryRenderer);
            // An entry with no stable key cannot be toggled.
            if (!browseId && settingType === 'disabledSidebarContents') continue;

            buttons.push(
                buttonItem(
                    {
                        title,
                    },
                    {
                        icon,
                        secondaryIcon: settingType === 'disabledSidebarContents' ?
                            configRead(settingType)?.includes(browseId) ?
                                'CHECK_BOX' : 'CHECK_BOX_OUTLINE_BLANK'
                            : null
                    },
                    [
                        settingType === 'disabledSidebarContents' ?
                            {
                                setClientSettingEndpoint: {
                                    settingDatas: [
                                        {
                                            clientSettingEnum: {
                                                item: 'disabledSidebarContents'
                                            },
                                            arrayValue: browseId
                                        }
                                    ]
                                }
                            } :
                            {
                                customAction: {
                                    action: 'SHOW_GUIDE_BUTTONS',
                                    parameters: {
                                        settingType,
                                        shown,
                                        idx,
                                        item
                                    }
                                }
                            },
                        ...(settingType === 'disabledSidebarContents' ? [{
                            customAction: {
                                action: 'RELOAD_GUIDE_OPTIONS',
                                parameters: {
                                    settingType,
                                    idx,
                                    item
                                }
                            }
                        }] : [])
                    ]
                )
            );
            idx++;
        }

        showModal(
            {
                title: settingType === 'disabledSidebarContents' ? t('settings.options.uiSettings.options.disableSidebarContents.title') : t('settings.options.uiSettings.options.sortSidebarContents.title'),
                subtitle: settingType === 'disabledSidebarContents' ? t('settings.options.uiSettings.options.disableSidebarContents.subtitle') : t('settings.options.uiSettings.options.sortSidebarContents.subtitle')
            },
            overlayPanelItemListRenderer(buttons),
            'tt-sidebar-settings',
            parameters === true
        );
    }).catch((err) => console.warn('Could not load the menu entries:', err));
}

export default showSetting;