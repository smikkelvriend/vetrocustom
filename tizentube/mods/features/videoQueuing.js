import resolveCommand from '../resolveCommand.js';
import { nextQueued } from '../utils/queueInsert.js';
import { loadQueue, saveQueue } from '../utils/queueStore.js';

window.queuedVideos = loadQueue();

function addListener() {
    const videoPlayer = document.querySelector('.html5-video-player');
    if (!videoPlayer) return setTimeout(addListener, 1000);

    videoPlayer.addEventListener('onStateChange', () => {
        const playerStateObject = videoPlayer.getPlayerStateObject();
        const videoData = videoPlayer.getVideoData();
        if (window.queuedVideos.videos.length === 0) return;
        // The previews on the home page run in the same player: they are not watching, and must not use up or start the queue.
        if (location.hash.indexOf('/watch') === -1 && !window.isPipPlaying) return;
        if (playerStateObject.isEnded) {
            const element = nextQueued(window.queuedVideos.videos, videoData.video_id, window.queuedVideos.lastVideoId);
            if (!element) {
                resolveCommand({ customAction: { action: 'CLEAR_QUEUE' } });
                return;
            }
            const videoWatchEndpoint = element.tileRenderer ? element.tileRenderer.onSelectCommand : element.lockupViewModel.rendererContext.commandContext.onTap.innertubeCommand;
            setTimeout(() => resolveCommand(videoWatchEndpoint), 500);
        } else if (playerStateObject.isPlaying) {
            document.getElementById('container')?.style.setProperty('opacity', '1', 'important');
            // Queued videos are whole {tileRenderer|lockupViewModel} items, so contentId is nested.
            if (window.queuedVideos.videos.find(v =>
                (v.tileRenderer?.contentId || v.lockupViewModel?.contentId || v.contentId) === videoData.video_id)) {
                if (window.queuedVideos.lastVideoId === videoData.video_id) return;
                window.queuedVideos.lastVideoId = videoData.video_id;
                saveQueue(window.queuedVideos);
            }
        }
    });
}

addListener();
