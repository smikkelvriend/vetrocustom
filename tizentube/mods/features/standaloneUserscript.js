export function redirectUrl(originalUrl) {
    if (!originalUrl) return originalUrl;

    try {
        if (typeof originalUrl === 'string' && originalUrl.startsWith('//')) originalUrl = originalUrl.replace('//', 'https://')
        const url = new URL(originalUrl, window.location.origin);
        const hostname = url.hostname;

        if (hostname === 'youtube.com' || hostname === 'www.youtube.com') {
            url.protocol = 'http:';
            url.host = 'localhost:8100';
            return url.toString();
        }

        if (hostname.endsWith('googlevideo.com') || hostname.endsWith('youtube.com')
            || hostname.endsWith('gstatic.com') || hostname.endsWith('.google.com')
            || hostname.endsWith('.googleapis.com') || hostname.endsWith('googleusercontent.com')
            || hostname.endsWith('.ggpht.com')) {
            // An address without a scheme gets the page's own, http: these hosts are always asked over https.
            url.protocol = 'https:';
            return 'http://localhost:8100/cors-bypass/' + url.toString();
        }
    } catch (e) {
        console.error('Failed to parse URL during interception:', e);
    }

    return originalUrl;
}

export default function () {
    const originalFetch = window.fetch;
    if (originalFetch) {
        window.fetch = function (input, init) {
            let targetUrl = '';
            let isRequestObject = false;

            if (typeof input === 'string') {
                targetUrl = redirectUrl(input);
            } else if (input instanceof URL) {
                targetUrl = redirectUrl(input.toString());
                input = new URL(targetUrl);
            } else if (input instanceof Request) {
                isRequestObject = true;
                targetUrl = redirectUrl(input.url);
            }

            if (isRequestObject) {
                if (input.method === 'POST' && targetUrl.indexOf('localhost') !== -1) {
                    const modifiedOptions = {
                        method: input.method,
                        headers: new Headers(input.headers),
                        mode: input.mode,
                        credentials: input.credentials,
                    };

                    if (input.body && !input.bodyUsed) {
                        return input.clone().arrayBuffer().then(function (buffer) {
                            modifiedOptions.body = buffer;

                            return originalFetch(targetUrl, modifiedOptions);
                        });
                    }

                    return originalFetch(targetUrl, modifiedOptions);
                }

                // Keep the Request object: passing only the URL dropped its method, headers and body.
                return originalFetch.call(this, new Request(targetUrl, input), init);
            }

            // Inputs that are neither a string, URL nor Request (targetUrl stays '') go through unchanged.
            return originalFetch.call(this, targetUrl || input, init);
        };
    }

    const originalOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (method, url, async, user, password) {
        const redirectedUrl = redirectUrl(url);
        if (redirectedUrl !== url) {
            async = true;
        }

        if (async === undefined) {
            async = true;
        }

        return originalOpen.apply(this, [method, redirectedUrl, async, user, password]);
    };

    if (navigator.sendBeacon) {
        const originalSendBeacon = navigator.sendBeacon;
        navigator.sendBeacon = function (url, data) {
            console.log("Beacon data:", data);
            return originalSendBeacon.apply(this, [redirectUrl(url), data]);
        };
    }

    // Keep the original getter: defining only a setter made `element.src` read as undefined.
    [HTMLImageElement, HTMLScriptElement].forEach(function (ElementClass) {
        const original = Object.getOwnPropertyDescriptor(ElementClass.prototype, 'src');
        Object.defineProperty(ElementClass.prototype, 'src', {
            configurable: true,
            enumerable: original ? original.enumerable : true,
            get: original && original.get,
            set: function (value) {
                const descriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'setAttribute');
                descriptor.value.call(this, 'src', redirectUrl(value));
            }
        });
    });
}