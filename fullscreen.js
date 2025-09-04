(function() {
    'use strict';
 
    function isTyping() {
        const a = document.activeElement;
        return a && (
            a.tagName === 'INPUT' ||
            a.isContentEditable
        );
    }
 
    document.addEventListener('keydown', e => {
        if (e.repeat || e.key.toLowerCase() !== 'm' || isTyping()) return;
 
        const f = document.fullscreenElement;
        if (f) {
            document.exitFullscreen();
        } else {
            const c = document.querySelector('.gm-style')?.parentElement;
            if (c?.requestFullscreen) {
                c.requestFullscreen();
            }
        }
    });
})();