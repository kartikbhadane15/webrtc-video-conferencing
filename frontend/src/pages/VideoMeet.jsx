import React, { useEffect, useRef, useState } from 'react'
import io from "socket.io-client";
import { Badge, IconButton, Snackbar, TextField, Tooltip } from '@mui/material';
import { Button } from '@mui/material';
import VideocamIcon from '@mui/icons-material/Videocam';
import VideocamOffIcon from '@mui/icons-material/VideocamOff'
import styles from "../styles/videoComponent.module.css";
import CallEndIcon from '@mui/icons-material/CallEnd'
import MicIcon from '@mui/icons-material/Mic'
import MicOffIcon from '@mui/icons-material/MicOff'
import ScreenShareIcon from '@mui/icons-material/ScreenShare';
import StopScreenShareIcon from '@mui/icons-material/StopScreenShare'
import ChatIcon from '@mui/icons-material/Chat'
import CloseIcon from '@mui/icons-material/Close'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import CheckIcon from '@mui/icons-material/Check'
import PeopleIcon from '@mui/icons-material/People'
import PanToolIcon from '@mui/icons-material/PanTool'
import EmojiEmotionsIcon from '@mui/icons-material/EmojiEmotions'
import LockIcon from '@mui/icons-material/Lock'
import LockOpenIcon from '@mui/icons-material/LockOpen'
import PushPinIcon from '@mui/icons-material/PushPin'
import PersonRemoveIcon from '@mui/icons-material/PersonRemove'
import { createTheme, ThemeProvider } from '@mui/material/styles';
import server from '../environment';

const darkTheme = createTheme({
    palette: {
        mode: 'dark',
        primary: { main: '#f59e0b' },
    },
    typography: {
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    },
});

const server_url = server;

var connections = {};

const peerConfigConnections = {
    "iceServers": [
        { "urls": "stun:stun.l.google.com:19302" }
    ]
}

export default function VideoMeetComponent() {

    var socketRef = useRef();
    let socketIdRef = useRef();

    let localVideoref = useRef();

    let [videoAvailable, setVideoAvailable] = useState(true);

    let [audioAvailable, setAudioAvailable] = useState(true);

    let [video, setVideo] = useState();

    let [audio, setAudio] = useState();

    let [screen, setScreen] = useState();

    let [showModal, setModal] = useState(true);

    let [screenAvailable, setScreenAvailable] = useState();

    let [messages, setMessages] = useState([])

    let [message, setMessage] = useState("");

    let [newMessages, setNewMessages] = useState(0);

    let [askForUsername, setAskForUsername] = useState(true);

    let [username, setUsername] = useState("");

    const videoRef = useRef([])

    let [videos, setVideos] = useState([])

    let [participants, setParticipants] = useState({})

    let [copied, setCopied] = useState(false)

    let [handRaised, setHandRaised] = useState(false)

    let [raisedHands, setRaisedHands] = useState({})

    let [reactions, setReactions] = useState({})

    let [showReactions, setShowReactions] = useState(false)

    let [showParticipants, setShowParticipants] = useState(false)

    let [mediaStates, setMediaStates] = useState({})

    let [adminId, setAdminId] = useState(null)

    let [isRoomLocked, setIsRoomLocked] = useState(false)

    let [pinnedId, setPinnedId] = useState(null)

    let [activeSpeakerId, setActiveSpeakerId] = useState(null)

    let [notice, setNotice] = useState("")

    const audioAnalysersRef = useRef({})

    // TODO
    // if(isChrome() === false) {


    // }

    useEffect(() => {
        console.log("HELLO")
        getPermissions();

        return () => {
            try {
                window.localStream?.getTracks().forEach(track => track.stop());
            } catch (e) { }
            Object.keys(connections).forEach((id) => {
                try {
                    connections[id].close();
                } catch (e) { }
                delete connections[id];
            });
            if (socketRef.current) {
                socketRef.current.disconnect();
                socketRef.current = null;
            }
        };
    }, [])

    let getDislayMedia = () => {
        if (screen) {
            if (navigator.mediaDevices.getDisplayMedia) {
                navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
                    .then(getDislayMediaSuccess)
                    .then((stream) => { })
                    .catch((e) => console.log(e))
            }
        }
    }

    const getPermissions = async () => {
        try {
            let hasVideo = false;
            let hasAudio = false;

            try {
                const videoPermission = await navigator.mediaDevices.getUserMedia({ video: true });
                if (videoPermission) {
                    hasVideo = true;
                    videoPermission.getTracks().forEach(track => track.stop());
                }
            } catch (e) {
                hasVideo = false;
            }
            setVideoAvailable(hasVideo);

            try {
                const audioPermission = await navigator.mediaDevices.getUserMedia({ audio: true });
                if (audioPermission) {
                    hasAudio = true;
                    audioPermission.getTracks().forEach(track => track.stop());
                }
            } catch (e) {
                hasAudio = false;
            }
            setAudioAvailable(hasAudio);

            if (navigator.mediaDevices.getDisplayMedia) {
                setScreenAvailable(true);
            } else {
                setScreenAvailable(false);
            }

            setVideo(hasVideo);
            setAudio(hasAudio);

            if (hasVideo || hasAudio) {
                const userMediaStream = await navigator.mediaDevices.getUserMedia({ video: hasVideo, audio: hasAudio });
                if (userMediaStream) {
                    window.localStream = userMediaStream;
                    if (localVideoref.current) {
                        localVideoref.current.srcObject = userMediaStream;
                    }
                }
            }
        } catch (error) {
            console.log(error);
        }
    };

    useEffect(() => {
        if (video !== undefined && audio !== undefined) {
            getUserMedia();
            if (socketRef.current && socketRef.current.connected) {
                socketRef.current.emit('media-state', { video: video === true, audio: audio === true });
            }
            console.log("SET STATE HAS ", video, audio);

        }
    }, [video, audio])

    useEffect(() => {
        if (askForUsername) return;

        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;

        const getAnalyserLevel = (key, stream) => {
            if (!stream || stream.getAudioTracks().length === 0) return 0;
            try {
                let entry = audioAnalysersRef.current[key];
                if (!entry || entry.stream !== stream) {
                    if (entry?.ctx) {
                        entry.ctx.close().catch(() => {});
                    }
                    const ctx = new AudioCtx();
                    const source = ctx.createMediaStreamSource(stream);
                    const analyser = ctx.createAnalyser();
                    analyser.fftSize = 256;
                    source.connect(analyser);
                    entry = {
                        stream,
                        ctx,
                        analyser,
                        dataArray: new Uint8Array(analyser.frequencyBinCount),
                    };
                    audioAnalysersRef.current[key] = entry;
                }
                if (entry.ctx.state === 'suspended') {
                    entry.ctx.resume().catch(() => {});
                }
                entry.analyser.getByteFrequencyData(entry.dataArray);
                let sum = 0;
                for (let i = 0; i < entry.dataArray.length; i++) {
                    sum += entry.dataArray[i];
                }
                return sum / entry.dataArray.length;
            } catch (e) {
                return 0;
            }
        };

        const interval = setInterval(() => {
            let loudestId = null;
            let maxLevel = 16;

            if (audio === true && window.localStream) {
                const localLevel = getAnalyserLevel('local', window.localStream);
                if (localLevel > maxLevel) {
                    maxLevel = localLevel;
                    loudestId = socketIdRef.current || 'local';
                }
            }

            videos.forEach((v) => {
                if (mediaStates[v.socketId]?.audio === false) return;
                const level = getAnalyserLevel(v.socketId, v.stream);
                if (level > maxLevel) {
                    maxLevel = level;
                    loudestId = v.socketId;
                }
            });

            setActiveSpeakerId(loudestId);
        }, 250);

        return () => {
            clearInterval(interval);
        };
    }, [askForUsername, videos, audio, mediaStates])

    useEffect(() => {
        return () => {
            Object.values(audioAnalysersRef.current).forEach((entry) => {
                try {
                    entry?.ctx?.close();
                } catch (e) { }
            });
            audioAnalysersRef.current = {};
        };
    }, [])
    let getMedia = () => {
        setVideo((prev) => (prev !== undefined ? prev : videoAvailable));
        setAudio((prev) => (prev !== undefined ? prev : audioAvailable));
        connectToSocketServer();
    }




    const addLocalStreamToPeer = (peerConnection, stream) => {
        if (!peerConnection || !stream) return;
        const senders = peerConnection.getSenders ? peerConnection.getSenders() : [];
        stream.getTracks().forEach((track) => {
            const existingSender = senders.find((s) => s.track && s.track.kind === track.kind);
            if (existingSender) {
                existingSender.replaceTrack(track).catch((e) => console.log(e));
            } else {
                peerConnection.addTrack(track, stream);
            }
        });
    };

    let getUserMediaSuccess = (stream) => {
        try {
            window.localStream.getTracks().forEach(track => track.stop())
        } catch (e) { console.log(e) }

        window.localStream = stream
        if (localVideoref.current) {
            localVideoref.current.srcObject = stream
        }

        for (let id in connections) {
            if (id === socketIdRef.current) continue

            addLocalStreamToPeer(connections[id], window.localStream)

            connections[id].createOffer().then((description) => {
                console.log(description)
                connections[id].setLocalDescription(description)
                    .then(() => {
                        socketRef.current?.emit('signal', id, JSON.stringify({ 'sdp': connections[id].localDescription }))
                    })
                    .catch(e => console.log(e))
            }).catch(e => console.log(e))
        }

        stream.getTracks().forEach(track => track.onended = () => {
            setVideo(false);
            setAudio(false);

            try {
                let tracks = localVideoref.current.srcObject.getTracks()
                tracks.forEach(track => track.stop())
            } catch (e) { console.log(e) }

            let blackSilence = (...args) => new MediaStream([black(...args), silence()])
            window.localStream = blackSilence()
            if (localVideoref.current) {
                localVideoref.current.srcObject = window.localStream
            }

            for (let id in connections) {
                addLocalStreamToPeer(connections[id], window.localStream)

                connections[id].createOffer().then((description) => {
                    connections[id].setLocalDescription(description)
                        .then(() => {
                            socketRef.current?.emit('signal', id, JSON.stringify({ 'sdp': connections[id].localDescription }))
                        })
                        .catch(e => console.log(e))
                }).catch(e => console.log(e))
            }
        })
    }

    let getUserMedia = () => {
        if ((video && videoAvailable) || (audio && audioAvailable)) {
            navigator.mediaDevices.getUserMedia({ video: video, audio: audio })
                .then(getUserMediaSuccess)
                .then((stream) => { })
                .catch((e) => console.log(e))
        } else {
            try {
                let tracks = localVideoref.current.srcObject.getTracks()
                tracks.forEach(track => track.stop())
            } catch (e) { }
        }
    }





    let getDislayMediaSuccess = (stream) => {
        console.log("HERE")
        try {
            window.localStream.getTracks().forEach(track => track.stop())
        } catch (e) { console.log(e) }

        window.localStream = stream
        if (localVideoref.current) {
            localVideoref.current.srcObject = stream
        }

        for (let id in connections) {
            if (id === socketIdRef.current) continue

            addLocalStreamToPeer(connections[id], window.localStream)

            connections[id].createOffer().then((description) => {
                connections[id].setLocalDescription(description)
                    .then(() => {
                        socketRef.current?.emit('signal', id, JSON.stringify({ 'sdp': connections[id].localDescription }))
                    })
                    .catch(e => console.log(e))
            }).catch(e => console.log(e))
        }

        stream.getTracks().forEach(track => track.onended = () => {
            setScreen(false)

            try {
                let tracks = localVideoref.current.srcObject.getTracks()
                tracks.forEach(track => track.stop())
            } catch (e) { console.log(e) }

            let blackSilence = (...args) => new MediaStream([black(...args), silence()])
            window.localStream = blackSilence()
            if (localVideoref.current) {
                localVideoref.current.srcObject = window.localStream
            }

            getUserMedia()

        })
    }

    let gotMessageFromServer = (fromId, message) => {
        var signal = JSON.parse(message)

        if (fromId !== socketIdRef.current && connections[fromId]) {
            if (signal.sdp) {
                connections[fromId].setRemoteDescription(new RTCSessionDescription(signal.sdp)).then(() => {
                    if (signal.sdp.type === 'offer') {
                        connections[fromId].createAnswer().then((description) => {
                            connections[fromId].setLocalDescription(description).then(() => {
                                socketRef.current.emit('signal', fromId, JSON.stringify({ 'sdp': connections[fromId].localDescription }))
                            }).catch(e => console.log(e))
                        }).catch(e => console.log(e))
                    }
                }).catch(e => console.log(e))
            }

            if (signal.ice) {
                connections[fromId].addIceCandidate(new RTCIceCandidate(signal.ice)).catch(e => console.log(e))
            }
        }
    }




    let connectToSocketServer = () => {
        socketRef.current = io.connect(server_url, { secure: false })

        socketRef.current.on('signal', gotMessageFromServer)

        socketRef.current.on('chat-message', addMessage)

        socketRef.current.on('raise-hand', (id, isRaised) => {
            setRaisedHands((prev) => ({ ...prev, [id]: isRaised }));
        })

        socketRef.current.on('emoji-reaction', (id, emoji) => {
            const reactionId = `${Date.now()}-${Math.random()}`;
            setReactions((prev) => ({ ...prev, [id]: { id: reactionId, emoji } }));
            setTimeout(() => {
                setReactions((prev) => {
                    if (prev[id]?.id !== reactionId) return prev;
                    const next = { ...prev };
                    delete next[id];
                    return next;
                });
            }, 2200);
        })

        socketRef.current.on('media-state', (id, state) => {
            setMediaStates((prev) => ({ ...prev, [id]: state }));
        })

        socketRef.current.on('admin-changed', (newAdminId) => {
            setAdminId(newAdminId);
        })

        socketRef.current.on('room-lock-changed', (locked) => {
            setIsRoomLocked(Boolean(locked));
            setNotice(locked ? "Room has been locked by the host" : "Room has been unlocked by the host");
        })

        socketRef.current.on('force-mute', () => {
            setAudio(false);
            setNotice("You were muted by the host");
        })

        socketRef.current.on('kicked', () => {
            setNotice("You were removed from the meeting by the host");
            setTimeout(() => {
                handleEndCall();
            }, 1200);
        })

        socketRef.current.on('room-locked', () => {
            setNotice("This meeting room is locked by the host");
            setAskForUsername(true);
            if (socketRef.current) {
                socketRef.current.disconnect();
                socketRef.current = null;
            }
        })

        socketRef.current.on('user-left', (id) => {
            setVideos((videos) => {
                const updatedVideos = videos.filter((video) => video.socketId !== id);
                videoRef.current = updatedVideos;
                return updatedVideos;
            });
            setPinnedId((prev) => (prev === id ? null : prev));
            setParticipants((prev) => {
                const next = { ...prev };
                delete next[id];
                return next;
            });
            setRaisedHands((prev) => {
                const next = { ...prev };
                delete next[id];
                return next;
            });
            setMediaStates((prev) => {
                const next = { ...prev };
                delete next[id];
                return next;
            });
            if (audioAnalysersRef.current[id]) {
                try {
                    audioAnalysersRef.current[id].ctx?.close();
                } catch (e) { }
                delete audioAnalysersRef.current[id];
            }
            if (connections[id]) {
                try {
                    connections[id].close();
                } catch (e) { }
                delete connections[id];
            }
        })

        socketRef.current.on('user-joined', (id, clients, roomUsers, roomMeta) => {
            if (roomUsers && typeof roomUsers === 'object') {
                setParticipants(roomUsers);
            }
            if (roomMeta && typeof roomMeta === 'object') {
                if (roomMeta.adminId) setAdminId(roomMeta.adminId);
                if (roomMeta.mediaStates) setMediaStates(roomMeta.mediaStates);
                if (roomMeta.raisedHands) setRaisedHands(roomMeta.raisedHands);
                if (typeof roomMeta.isLocked === 'boolean') setIsRoomLocked(roomMeta.isLocked);
            }
            if (!Array.isArray(clients)) return;
            clients.forEach((socketListId) => {
                if (connections[socketListId]) return;

                connections[socketListId] = new RTCPeerConnection(peerConfigConnections)
                    // Wait for their ice candidate       
                    connections[socketListId].onicecandidate = function (event) {
                        if (event.candidate != null) {
                            socketRef.current.emit('signal', socketListId, JSON.stringify({ 'ice': event.candidate }))
                        }
                    }

                    // Wait for their video stream
                    connections[socketListId].ontrack = (event) => {
                        const remoteStream = (event.streams && event.streams[0]) || new MediaStream([event.track]);
                        setVideos((videos) => {
                            const videoExists = videos.find(video => video.socketId === socketListId);
                            let updatedVideos;
                            if (videoExists) {
                                updatedVideos = videos.map(video =>
                                    video.socketId === socketListId ? { ...video, stream: remoteStream } : video
                                );
                            } else {
                                updatedVideos = [
                                    ...videos,
                                    {
                                        socketId: socketListId,
                                        stream: remoteStream,
                                        autoplay: true,
                                        playsinline: true
                                    }
                                ];
                            }
                            videoRef.current = updatedVideos;
                            return updatedVideos;
                        });
                    };


                    // Add the local video stream
                    if (window.localStream !== undefined && window.localStream !== null) {
                        addLocalStreamToPeer(connections[socketListId], window.localStream)
                    } else {
                        let blackSilence = (...args) => new MediaStream([black(...args), silence()])
                        window.localStream = blackSilence()
                        addLocalStreamToPeer(connections[socketListId], window.localStream)
                    }
                })

                if (id === socketIdRef.current) {
                    for (let id2 in connections) {
                        if (id2 === socketIdRef.current) continue

                        try {
                            addLocalStreamToPeer(connections[id2], window.localStream)
                        } catch (e) { }

                        connections[id2].createOffer().then((description) => {
                            connections[id2].setLocalDescription(description)
                                .then(() => {
                                    socketRef.current?.emit('signal', id2, JSON.stringify({ 'sdp': connections[id2].localDescription }))
                                })
                                .catch(e => console.log(e))
                        }).catch(e => console.log(e))
                    }
                }
            })

        socketRef.current.on('connect', () => {
            socketRef.current.emit('join-call', window.location.href, username, {
                video: video === true,
                audio: audio === true,
            })
            socketIdRef.current = socketRef.current.id
        })
    }

    let silence = () => {
        let ctx = new AudioContext()
        let oscillator = ctx.createOscillator()
        let dst = oscillator.connect(ctx.createMediaStreamDestination())
        oscillator.start()
        ctx.resume()
        return Object.assign(dst.stream.getAudioTracks()[0], { enabled: false })
    }
    let black = ({ width = 640, height = 480 } = {}) => {
        let canvas = Object.assign(document.createElement("canvas"), { width, height })
        canvas.getContext('2d').fillRect(0, 0, width, height)
        let stream = canvas.captureStream()
        return Object.assign(stream.getVideoTracks()[0], { enabled: false })
    }

    let handleVideo = () => {
        setVideo(!video);
        // getUserMedia();
    }
    let handleAudio = () => {
        setAudio(!audio)
        // getUserMedia();
    }

    useEffect(() => {
        if (screen !== undefined) {
            getDislayMedia();
        }
    }, [screen])
    let handleScreen = () => {
        setScreen(!screen);
    }

    let handleEndCall = () => {
        try {
            let tracks = localVideoref.current.srcObject.getTracks()
            tracks.forEach(track => track.stop())
        } catch (e) { }
        Object.keys(connections).forEach((id) => {
            try {
                connections[id].close();
            } catch (e) { }
            delete connections[id];
        });
        if (socketRef.current) {
            socketRef.current.disconnect();
            socketRef.current = null;
        }
        window.location.href = "/"
    }

    let openChat = () => {
        setShowParticipants(false);
        setModal(true);
        setNewMessages(0);
    }
    let closeChat = () => {
        setModal(false);
    }
    let handleMessage = (e) => {
        setMessage(e.target.value);
    }

    const addMessage = (data, sender, socketIdSender) => {
        setMessages((prevMessages) => [
            ...prevMessages,
            { sender: sender, data: data }
        ]);
        if (socketIdSender !== socketIdRef.current) {
            setNewMessages((prevNewMessages) => prevNewMessages + 1);
        }
    };



    let sendMessage = () => {
        if (!message.trim() || !socketRef.current) return;
        socketRef.current.emit('chat-message', message, username)
        setMessage("");
    }

    
    let connect = () => {
        setAskForUsername(false);
        getMedia();
    }

    const handleCopyInviteLink = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (e) {
            console.log(e);
        }
    }

    const handleToggleHand = () => {
        const next = !handRaised;
        setHandRaised(next);
        if (socketRef.current) {
            socketRef.current.emit('raise-hand', next);
        }
    }

    const handleSendReaction = (emoji) => {
        if (socketRef.current) {
            socketRef.current.emit('emoji-reaction', emoji);
        }
        setShowReactions(false);
    }

    const reactionEmojis = ['👍', '❤️', '😂', '👏', '🎉', '🔥'];

    const participantCount = Math.max(1, Object.keys(participants).length || (videos.length + 1));
    const participantEntries = Object.keys(participants).length > 0
        ? Object.entries(participants)
        : [[socketIdRef.current || 'local', username.trim() || 'You']];
    const isAdmin = Boolean(adminId && socketIdRef.current && adminId === socketIdRef.current);

    const handleToggleRoomLock = () => {
        if (!isAdmin || !socketRef.current) return;
        socketRef.current.emit('toggle-room-lock', !isRoomLocked);
    };

    const handleAdminMute = (targetId) => {
        if (!isAdmin || !socketRef.current) return;
        socketRef.current.emit('admin-mute', targetId);
    };

    const handleAdminKick = (targetId) => {
        if (!isAdmin || !socketRef.current) return;
        socketRef.current.emit('admin-kick', targetId);
    };

    const pinnedVideo = pinnedId ? videos.find((v) => v.socketId === pinnedId) : null;
    const stripVideos = pinnedVideo ? videos.filter((v) => v.socketId !== pinnedId) : [];

    const renderRemoteTile = (videoItem) => {
        const displayName = participants[videoItem.socketId] || "Guest";
        const peerMedia = mediaStates[videoItem.socketId] || { video: true, audio: true };
        const isMuted = peerMedia.audio === false;
        const isCamOff = peerMedia.video === false;
        const isHost = videoItem.socketId === adminId;
        const isSpeaking = activeSpeakerId === videoItem.socketId && !isMuted;
        const isPinned = pinnedId === videoItem.socketId;

        return (
            <div
                className={`${styles.remoteVideoTile} ${isSpeaking ? styles.activeSpeaker : ''}`}
                key={videoItem.socketId}
                onClick={() => setPinnedId((prev) => (prev === videoItem.socketId ? null : videoItem.socketId))}
                title={isPinned ? "Click to unpin" : "Click to spotlight"}
            >
                <video
                    data-socket={videoItem.socketId}
                    ref={ref => {
                        if (ref && videoItem.stream) {
                            ref.srcObject = videoItem.stream;
                        }
                    }}
                    autoPlay
                />
                {isCamOff && (
                    <div className={styles.cameraOffOverlay}>
                        <span className={styles.cameraOffAvatar}>{displayName.charAt(0)}</span>
                        <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Camera off</span>
                    </div>
                )}
                <div className={styles.tileTopLeft}>
                    {isHost && <span className={styles.hostPill}>Host</span>}
                    {isMuted && (
                        <span className={styles.mutedPill}>
                            <MicOffIcon sx={{ fontSize: 14 }} />
                        </span>
                    )}
                </div>
                <span className={styles.videoNameTag}>{displayName}</span>
                {raisedHands[videoItem.socketId] && (
                    <span className={styles.handRaisedBadge}>✋ Raised</span>
                )}
                <span className={styles.pinBadge}>
                    <PushPinIcon sx={{ fontSize: 13 }} />
                    {isPinned ? "Pinned" : "Pin"}
                </span>
                {reactions[videoItem.socketId] && (
                    <span key={reactions[videoItem.socketId].id} className={styles.floatingReaction}>
                        {reactions[videoItem.socketId].emoji}
                    </span>
                )}
            </div>
        );
    };


    return (
        <ThemeProvider theme={darkTheme}>
            {askForUsername === true ? (
                <div className={styles.lobbyContainer}>
                    <div className={styles.lobbyCard}>
                        <div className={styles.lobbyPreviewWrapper}>
                            <video className={styles.lobbyPreviewVideo} ref={localVideoref} autoPlay muted></video>
                            {video !== true && (
                                <div className={styles.lobbyCameraOff}>
                                    <VideocamOffIcon sx={{ fontSize: 40 }} />
                                    <span>Camera is off</span>
                                </div>
                            )}
                            <span className={styles.lobbyPreviewLabel}>Camera Preview</span>
                            <div className={styles.lobbyMediaControls}>
                                <Tooltip title={video === true ? "Turn off camera" : "Turn on camera"}>
                                    <IconButton
                                        onClick={handleVideo}
                                        disabled={!videoAvailable}
                                        className={`${styles.controlBtn} ${video !== true ? styles.controlBtnOff : ''}`}
                                    >
                                        {video === true ? <VideocamIcon /> : <VideocamOffIcon />}
                                    </IconButton>
                                </Tooltip>
                                <Tooltip title={audio === true ? "Mute microphone" : "Unmute microphone"}>
                                    <IconButton
                                        onClick={handleAudio}
                                        disabled={!audioAvailable}
                                        className={`${styles.controlBtn} ${audio !== true ? styles.controlBtnOff : ''}`}
                                    >
                                        {audio === true ? <MicIcon /> : <MicOffIcon />}
                                    </IconButton>
                                </Tooltip>
                            </div>
                        </div>

                        <div className={styles.lobbyControls}>
                            <div>
                                <h2>Ready to join?</h2>
                                <p>Enter your display name below to connect to the meeting room.</p>
                            </div>
                            <TextField
                                id="lobby-username"
                                label="Display Name"
                                value={username}
                                onChange={e => setUsername(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') connect();
                                }}
                                variant="outlined"
                                fullWidth
                            />
                            <Button
                                variant="contained"
                                size="large"
                                onClick={connect}
                                sx={{ py: 1.3, fontWeight: 700, color: '#0b1120', borderRadius: '12px' }}
                            >
                                Join Meeting
                            </Button>
                        </div>
                    </div>
                </div>
            ) : (
                <div className={styles.meetVideoContainer}>
                    <div className={styles.videoStage}>
                        {videos.length === 0 ? (
                            <div className={styles.waitingState}>
                                <h3>Waiting for others to join...</h3>
                                <p>Share this room URL so participants can connect.</p>
                            </div>
                        ) : pinnedVideo ? (
                            <div className={styles.spotlightLayout}>
                                <div className={styles.spotlightMain}>
                                    {renderRemoteTile(pinnedVideo)}
                                </div>
                                {stripVideos.length > 0 && (
                                    <div className={styles.spotlightStrip}>
                                        {stripVideos.map((v) => renderRemoteTile(v))}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className={styles.conferenceView}>
                                {videos.map((v) => renderRemoteTile(v))}
                            </div>
                        )}
                    </div>

                    <div className={`${styles.localVideoWrapper} ${activeSpeakerId === (socketIdRef.current || 'local') && audio === true ? styles.activeSpeaker : ''}`}>
                        <video className={styles.meetUserVideo} ref={localVideoref} autoPlay muted></video>
                        {video !== true && (
                            <div className={styles.cameraOffOverlay}>
                                <span className={styles.cameraOffAvatar} style={{ width: 44, height: 44, fontSize: '1.1rem' }}>
                                    {(username.trim() || "Y").charAt(0)}
                                </span>
                            </div>
                        )}
                        <div className={styles.tileTopLeft}>
                            {isAdmin && <span className={styles.hostPill}>Host</span>}
                            {audio !== true && (
                                <span className={styles.mutedPill}>
                                    <MicOffIcon sx={{ fontSize: 13 }} />
                                </span>
                            )}
                        </div>
                        <span className={styles.videoNameTag}>
                            {username.trim() || "You"} (You)
                        </span>
                        {handRaised && (
                            <span className={styles.handRaisedBadge}>✋</span>
                        )}
                        {reactions[socketIdRef.current] && (
                            <span key={reactions[socketIdRef.current].id} className={styles.floatingReaction}>
                                {reactions[socketIdRef.current].emoji}
                            </span>
                        )}
                    </div>

                    {showReactions && (
                        <div className={styles.reactionPicker}>
                            {reactionEmojis.map((emoji) => (
                                <button
                                    key={emoji}
                                    type="button"
                                    className={styles.reactionEmojiBtn}
                                    onClick={() => handleSendReaction(emoji)}
                                >
                                    {emoji}
                                </button>
                            ))}
                        </div>
                    )}

                    <div className={styles.buttonContainers}>
                        <IconButton
                            onClick={handleVideo}
                            className={`${styles.controlBtn} ${video !== true ? styles.controlBtnOff : ''}`}
                        >
                            {(video === true) ? <VideocamIcon /> : <VideocamOffIcon />}
                        </IconButton>
                        <IconButton
                            onClick={handleAudio}
                            className={`${styles.controlBtn} ${audio !== true ? styles.controlBtnOff : ''}`}
                        >
                            {audio === true ? <MicIcon /> : <MicOffIcon />}
                        </IconButton>

                        {screenAvailable === true && (
                            <IconButton onClick={handleScreen} className={styles.controlBtn}>
                                {screen === true ? <ScreenShareIcon /> : <StopScreenShareIcon />}
                            </IconButton>
                        )}

                        <Badge badgeContent={newMessages} max={999} color='primary'>
                            <IconButton
                                onClick={() => {
                                    if (!showModal) {
                                        openChat();
                                    } else {
                                        closeChat();
                                    }
                                }}
                                className={styles.controlBtn}
                            >
                                <ChatIcon />
                            </IconButton>
                        </Badge>

                        <Tooltip title={handRaised ? "Lower hand" : "Raise hand"}>
                            <IconButton
                                onClick={handleToggleHand}
                                className={`${styles.controlBtn} ${handRaised ? styles.controlBtnActive : ''}`}
                            >
                                <PanToolIcon />
                            </IconButton>
                        </Tooltip>

                        <Tooltip title="Send reaction">
                            <IconButton
                                onClick={() => setShowReactions((prev) => !prev)}
                                className={`${styles.controlBtn} ${showReactions ? styles.controlBtnActive : ''}`}
                            >
                                <EmojiEmotionsIcon />
                            </IconButton>
                        </Tooltip>

                        <Tooltip title={copied ? "Link copied!" : "Copy invite link"}>
                            <IconButton onClick={handleCopyInviteLink} className={styles.controlBtn}>
                                {copied ? <CheckIcon /> : <ContentCopyIcon />}
                            </IconButton>
                        </Tooltip>

                        <Tooltip title={`${participantCount} participant${participantCount === 1 ? '' : 's'} in call`}>
                            <Badge badgeContent={participantCount} max={99} color='primary'>
                                <IconButton
                                    onClick={() => {
                                        setModal(false);
                                        setShowParticipants((prev) => !prev);
                                    }}
                                    className={`${styles.controlBtn} ${showParticipants ? styles.controlBtnActive : ''}`}
                                >
                                    <PeopleIcon />
                                </IconButton>
                            </Badge>
                        </Tooltip>

                        {isAdmin && (
                            <Tooltip title={isRoomLocked ? "Unlock room" : "Lock room"}>
                                <IconButton
                                    onClick={handleToggleRoomLock}
                                    className={`${styles.controlBtn} ${isRoomLocked ? styles.controlBtnActive : ''}`}
                                >
                                    {isRoomLocked ? <LockIcon /> : <LockOpenIcon />}
                                </IconButton>
                            </Tooltip>
                        )}

                        <IconButton onClick={handleEndCall} className={styles.endCallBtn}>
                            <CallEndIcon />
                        </IconButton>
                    </div>

                    <Snackbar
                        open={copied || Boolean(notice)}
                        autoHideDuration={2500}
                        onClose={() => {
                            setCopied(false);
                            setNotice("");
                        }}
                        message={copied ? "Invite link copied to clipboard!" : notice}
                    />

                    {showParticipants && (
                        <div className={styles.chatRoom}>
                            <div className={styles.chatContainer}>
                                <div className={styles.chatHeader}>
                                    <h2>Participants ({participantCount})</h2>
                                    <IconButton onClick={() => setShowParticipants(false)} size="small" sx={{ color: '#94a3b8' }}>
                                        <CloseIcon />
                                    </IconButton>
                                </div>

                                <div className={styles.participantsList}>
                                    {participantEntries.map(([id, name]) => {
                                        const isMe = id === socketIdRef.current || id === 'local';
                                        const displayName = name || 'Guest';
                                        const isRaised = isMe ? handRaised : Boolean(raisedHands[id]);
                                        const isRowHost = id === adminId;
                                        const isRowMuted = isMe ? audio !== true : mediaStates[id]?.audio === false;
                                        return (
                                            <div className={styles.participantRow} key={id}>
                                                <div className={styles.participantInfo}>
                                                    <span className={styles.participantAvatar}>
                                                        {displayName.charAt(0)}
                                                    </span>
                                                    <span className={styles.participantName}>
                                                        {displayName}{isMe ? ' (You)' : ''}
                                                    </span>
                                                    {isRowHost && <span className={styles.hostTagSmall}>Host</span>}
                                                </div>
                                                <div className={styles.participantActions}>
                                                    {isRaised && <span title="Hand raised">✋</span>}
                                                    {isRowMuted && <MicOffIcon sx={{ fontSize: 16, color: '#f87171' }} />}
                                                    {isAdmin && !isMe && (
                                                        <>
                                                            <Tooltip title="Mute participant">
                                                                <IconButton
                                                                    size="small"
                                                                    onClick={() => handleAdminMute(id)}
                                                                    sx={{ color: '#94a3b8' }}
                                                                >
                                                                    <MicOffIcon fontSize="small" />
                                                                </IconButton>
                                                            </Tooltip>
                                                            <Tooltip title="Remove participant">
                                                                <IconButton
                                                                    size="small"
                                                                    onClick={() => handleAdminKick(id)}
                                                                    sx={{ color: '#f87171' }}
                                                                >
                                                                    <PersonRemoveIcon fontSize="small" />
                                                                </IconButton>
                                                            </Tooltip>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    )}

                    {showModal && (
                        <div className={styles.chatRoom}>
                            <div className={styles.chatContainer}>
                                <div className={styles.chatHeader}>
                                    <h2>Meeting Chat</h2>
                                    <IconButton onClick={closeChat} size="small" sx={{ color: '#94a3b8' }}>
                                        <CloseIcon />
                                    </IconButton>
                                </div>

                                <div className={styles.chattingDisplay}>
                                    {messages.length !== 0 ? messages.map((item, index) => (
                                        <div className={styles.chatBubble} key={index}>
                                            <p className={styles.chatSender}>{item.sender || "Guest"}</p>
                                            <p className={styles.chatText}>{item.data}</p>
                                        </div>
                                    )) : <p className={styles.chatEmpty}>No messages yet. Say hello!</p>}
                                </div>

                                <div className={styles.chattingArea}>
                                    <TextField
                                        value={message}
                                        onChange={(e) => setMessage(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') sendMessage();
                                        }}
                                        id="chat-input"
                                        label="Type a message"
                                        size="small"
                                        variant="outlined"
                                        fullWidth
                                    />
                                    <Button
                                        variant='contained'
                                        onClick={sendMessage}
                                        sx={{ fontWeight: 700, color: '#0b1120', borderRadius: '10px', px: 2.5 }}
                                    >
                                        Send
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </ThemeProvider>
    )
}
