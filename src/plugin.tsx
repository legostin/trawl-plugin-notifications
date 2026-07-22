const host = window.__TRAWL__;

function Panel() {
  return <div style={{ padding: 16 }}>Notifications — coming up.</div>;
}

if (host) {
  host.registerMode({ id: "notifications", label: "Notifications", component: Panel });
}
