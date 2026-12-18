import { ConfirmationHost } from "./components/Modal";
import { ToastContainer } from "react-toastify";
import {showLogout} from "./utils/notify";

import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import SessionScope from "./SessionScope";

import "./index.css";

showLogout();
ReactDOM.createRoot(
  document.getElementById("root")
).render(

  <React.StrictMode>

    <BrowserRouter>

      <SessionScope/><ConfirmationHost/><ToastContainer theme="dark" position="bottom-right" autoClose={3200} limit={3} pauseOnFocusLoss={false}/>

    </BrowserRouter>

  </React.StrictMode>

);
