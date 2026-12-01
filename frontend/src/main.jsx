import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./index.css";
import App from "./App.jsx";
import Authcontext from "./context/Authcontext.jsx";
import UserContext from "./context/UserContext.jsx";
import ListingContext from "./context/ListingContext.jsx";
import Bookingcontext from "./context/Bookingcontext.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <Authcontext>
        <UserContext>
          <ListingContext>
            <Bookingcontext>
              <App />
            </Bookingcontext>
          </ListingContext>
        </UserContext>
      </Authcontext>
    </BrowserRouter>
  </StrictMode>,
);
