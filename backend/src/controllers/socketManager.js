import { Server } from "socket.io"

let connections = {}
let messages = {}
let timeOnline = {}
let usernames = {}
let raisedHands = {}
let mediaStates = {}
let admins = {}
let lockedRooms = {}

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

        socket.on("join-call", (path, username, initialMediaState) => {

            if (lockedRooms[path] && connections[path] && connections[path].length > 0) {
                io.to(socket.id).emit("room-locked");
                return;
            }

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
                    delete mediaStates[oldId];
                    if (admins[path] === oldId) {
                        admins[path] = socket.id;
                    }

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

            if (!admins[path] || !connections[path].includes(admins[path])) {
                admins[path] = socket.id;
            }

            timeOnline[socket.id] = new Date();
            usernames[socket.id] = displayName;
            mediaStates[socket.id] = {
                video: initialMediaState?.video !== false,
                audio: initialMediaState?.audio !== false,
            };

            const roomUsers = {};
            const roomMediaStates = {};
            const roomRaisedHands = {};
            connections[path].forEach((id) => {
                roomUsers[id] = usernames[id] || "Guest";
                roomMediaStates[id] = mediaStates[id] || { video: true, audio: true };
                if (raisedHands[id]) {
                    roomRaisedHands[id] = true;
                }
            });

            for(let a = 0; a < connections[path].length; a++) {
                io.to(connections[path][a]).emit("user-joined", socket.id, connections[path], roomUsers, {
                    adminId: admins[path],
                    mediaStates: roomMediaStates,
                    raisedHands: roomRaisedHands,
                    isLocked: Boolean(lockedRooms[path]),
                });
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

        socket.on("media-state", (state) => {
            const matchingRoom = findRoomBySocketId(socket.id);
            if (!matchingRoom) return;

            mediaStates[socket.id] = {
                video: Boolean(state?.video),
                audio: Boolean(state?.audio),
            };

            connections[matchingRoom].forEach((elem) => {
                io.to(elem).emit("media-state", socket.id, mediaStates[socket.id]);
            });
        });

        socket.on("admin-mute", (targetId) => {
            const matchingRoom = findRoomBySocketId(socket.id);
            if (!matchingRoom || admins[matchingRoom] !== socket.id) return;
            io.to(targetId).emit("force-mute");
        });

        socket.on("admin-kick", (targetId) => {
            const matchingRoom = findRoomBySocketId(socket.id);
            if (!matchingRoom || admins[matchingRoom] !== socket.id || targetId === socket.id) return;
            io.to(targetId).emit("kicked");
            const targetSocket = io.sockets.sockets.get(targetId);
            if (targetSocket) {
                targetSocket.disconnect(true);
            }
        });

        socket.on("toggle-room-lock", (isLocked) => {
            const matchingRoom = findRoomBySocketId(socket.id);
            if (!matchingRoom || admins[matchingRoom] !== socket.id) return;
            lockedRooms[matchingRoom] = Boolean(isLocked);
            connections[matchingRoom].forEach((elem) => {
                io.to(elem).emit("room-lock-changed", lockedRooms[matchingRoom]);
            });
        });

        socket.on("disconnect", () => {

            var diffTime = Math.abs(timeOnline[socket.id] - new Date());
            delete timeOnline[socket.id];
            delete usernames[socket.id];
            delete raisedHands[socket.id];
            delete mediaStates[socket.id];

            for (const [roomKey, value] of Object.entries(connections)) {
                const index = value.indexOf(socket.id);
                if (index !== -1) {
                    for (let a = 0; a < connections[roomKey].length; ++a) {
                        io.to(connections[roomKey][a]).emit("user-left", socket.id);
                    }

                    connections[roomKey].splice(index, 1);

                    if (connections[roomKey].length === 0) {
                        delete connections[roomKey];
                        delete admins[roomKey];
                        delete lockedRooms[roomKey];
                    } else if (admins[roomKey] === socket.id) {
                        admins[roomKey] = connections[roomKey][0];
                        connections[roomKey].forEach((elem) => {
                            io.to(elem).emit("admin-changed", admins[roomKey]);
                        });
                    }
                    break;
                }
            }

        })
    });
};

export default connectToSocket;