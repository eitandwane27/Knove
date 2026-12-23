import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import AccountProvider from "./Account.jsx";
import "@fontsource-variable/gabarito";
import "./styles.css";

createRoot(document.getElementById("root")).render(<AccountProvider><App /></AccountProvider>);
