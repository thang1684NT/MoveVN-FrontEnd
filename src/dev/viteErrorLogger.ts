// Keep the development error listener in an external module so index.html
// does not need a generated HTML-proxy module for this script.
if (import.meta.hot) {
  import.meta.hot.on("vite:error", ({ err }) => {
    if (err) console.error([err.message, err.frame].filter(Boolean).join("\n"));
  });
}

export {};
