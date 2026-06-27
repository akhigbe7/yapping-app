import { createBrowserRouter } from "react-router";
import { Root } from "./Root";
import { Login } from "./components/Login";
import { Signup } from "./components/Signup";
import { ChatApp } from "./components/ChatApp";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: Root,
    children: [
      { index: true, Component: ChatApp },
      { path: "login", Component: Login },
      { path: "signup", Component: Signup },
    ],
  },
]);