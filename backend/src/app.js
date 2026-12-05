import express from "express";
import { createServer } from "node:http";
import { existsSync } from "node:fs";

const envPath = new URL("../.env", import.meta.url);
if (existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

import { Server } from "socket.io";

import mongoose from "mongoose";

import cors from "cors";
import connectToSocket from "./controllers/socketManager.js";

import userRoutes from "./routes/users.routes.js";

const app = express();
const server = createServer(app);
const io =  connectToSocket(server);

app.set("port", process.env.PORT || 8000);
app.use(cors());
app.use(express.json({ limit: "40kb" }));
app.use(express.urlencoded({ limit: "40kb" , extended: true}));

app.use("/api/v1/users", userRoutes);

// app.get("/home", (req, res) => {
//   return res.json({ hello: "World" });
// });

const start = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is not set in environment variables");
  }

  const connectionDb = await mongoose.connect(process.env.MONGO_URI);

  console.log(`MONGO Connected DB Host: ${connectionDb.connection.host}`);

  server.listen(app.get("port"), () => {
    console.log("LISTENING ON PORT 8000");
  });
};

start();
