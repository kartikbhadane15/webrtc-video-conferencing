import { Server } from "socket.io"

let connections = {}
let messages = {}
let timeOnline = {}
let usernames = {}
let raisedHands = {}

const findRoomBySocketId = (socketId) => {
    for (const [roomKey, members] of Object.entries(connections)) {
        if (members.includes(socketId)) {
            return roomKey;
        }
    }
    return null;
};

export const connectToSocket = (server) => {
    const io = new Server(server, {
        cors: {
            origin: "*",
            methods: ["GET", "POST"],
            allowedHeaders: ["*"],
            credentials: true
        }
    });

    io.on("connection", (socket) => {

        console.log("New connection established with socket id: ", socket.id);

        socket.on("join-call", (path, username) => {

            if (connections[path] === undefined) {
                connections[path] = [];
            }

            const displayName = (typeof username === "string" && username.trim()) ? username.trim() : "Guest";

            if (displayName !== "Guest") {
                const duplicateIds = connections[path].filter(
                    (id) => id !== socket.id && usernames[id] && usernames[id].toLowerCase() === displayName.toLowerCase()
                );

                duplicateIds.forEach((oldId) => {
                    const idx = connections[path].indexOf(oldId);
                    if (idx !== -1) {
                        connections[path].splice(idx, 1);
                    }
                    delete usernames[oldId];
                    delete raisedHands[oldId];
                    delete timeOnline[oldId];

                    connections[path].forEach((elem) => {
                        io.to(elem).emit("user-left", oldId);
                    });

                    const oldSocket = io.sockets.sockets.get(oldId);
                    if (oldSocket) {
                        oldSocket.disconnect(true);
                    }
                });
            }

            if (!connections[path].includes(socket.id)) {
                connections[path].push(socket.id);
            }

            timeOnline[socket.id] = new Date();
            usernames[socket.id] = displayName;

            const roomUsers = {};
            connections[path].forEach((id) => {
                roomUsers[id] = usernames[id] || "Guest";
            });

            for(let a = 0; a < connections[path].length; a++) {
                io.to(connections[path][a]).emit("user-joined", socket.id, connections[path], roomUsers);
            }

            if(messages[path] !== undefined) {
                for(let a = 0; a < messages[path].length; ++a) {
                    io.to(socket.id).emit(
                        "chat-message",
                        messages[path][a]['data'],
                        messages[path][a]['sender'],
                        messages[path][a]['socket-id-sender']
                    );
                }
            }
        });

        socket.on("signal", (toId, message) => {
            io.to(toId).emit("signal", socket.id, message);
        });

        socket.on("chat-message", (data, sender) => {
            
            const [matchingRoom , found] = Object.entries(connections)
            .reduce(([room, isFound] ,[roomKey, roomValue]) => {
                if(!isFound && roomValue.includes(socket.id)) {
                    return [roomKey, true];
                }

                return [room, isFound];

        }, ["", false]);

        if(found === true) {
            if(messages[matchingRoom] === undefined) {
                messages[matchingRoom] = [];
            }
            messages[matchingRoom].push({ 'sender': sender,'data': data, 'socket-id-sender': socket.id });
            console.log("message", matchingRoom, ":", data, "from", sender);

            connections[matchingRoom].forEach(elem => {
                io.to(elem).emit("chat-message", data, sender, socket.id);
            });
        }

    });

        socket.on("raise-hand", (isRaised) => {
            const matchingRoom = findRoomBySocketId(socket.id);
            if (!matchingRoom) return;

            if (isRaised) {
                raisedHands[socket.id] = true;
            } else {
                delete raisedHands[socket.id];
            }

            connections[matchingRoom].forEach((elem) => {
                io.to(elem).emit("raise-hand", socket.id, Boolean(isRaised));
            });
        });

        socket.on("emoji-reaction", (emoji) => {
            const matchingRoom = findRoomBySocketId(socket.id);
            if (!matchingRoom || typeof emoji !== "string") return;

            connections[matchingRoom].forEach((elem) => {
                io.to(elem).emit("emoji-reaction", socket.id, emoji);
            });
        });

        socket.on("disconnect", () => {

            var diffTime = Math.abs(timeOnline[socket.id] - new Date());
            delete timeOnline[socket.id];
            delete usernames[socket.id];
            delete raisedHands[socket.id];

            for (const [roomKey, value] of Object.entries(connections)) {
                const index = value.indexOf(socket.id);
                if (index !== -1) {
                    for (let a = 0; a < connections[roomKey].length; ++a) {
                        io.to(connections[roomKey][a]).emit("user-left", socket.id);
                    }

                    connections[roomKey].splice(index, 1);

                    if (connections[roomKey].length === 0) {
                        delete connections[roomKey];
                    }
                    break;
                }
            }

        })
    });
};

export default connectToSocket;