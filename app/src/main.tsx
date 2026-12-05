import { render } from "preact";
import { App } from "./app.tsx";
import "./stile.css";

render(<App />, document.getElementById("app")!);

// Fuori dallo sviluppo: l'app si apre anche senza campo.
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
