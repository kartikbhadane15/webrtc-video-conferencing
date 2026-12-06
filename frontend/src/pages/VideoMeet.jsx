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
            console.log("SET STATE HAS ", video, audio);

        }
    }, [video, audio])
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

        socketRef.current.on('user-left', (id) => {
            setVideos((videos) => {
                const updatedVideos = videos.filter((video) => video.socketId !== id);
                videoRef.current = updatedVideos;
                return updatedVideos;
            });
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
            if (connections[id]) {
                try {
                    connections[id].close();
                } catch (e) { }
                delete connections[id];
            }
        })

        socketRef.current.on('user-joined', (id, clients, roomUsers) => {
            if (roomUsers && typeof roomUsers === 'object') {
                setParticipants(roomUsers);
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
            socketRef.current.emit('join-call', window.location.href, username)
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
                        ) : (
                            <div className={styles.conferenceView}>
                                {videos.map((video) => (
                                    <div className={styles.remoteVideoTile} key={video.socketId}>
                                        <video
                                            data-socket={video.socketId}
                                            ref={ref => {
                                                if (ref && video.stream) {
                                                    ref.srcObject = video.stream;
                                                }
                                            }}
                                            autoPlay
                                        />
                                        <span className={styles.videoNameTag}>
                                            {participants[video.socketId] || "Guest"}
                                        </span>
                                        {raisedHands[video.socketId] && (
                                            <span className={styles.handRaisedBadge}>✋ Raised</span>
                                        )}
                                        {reactions[video.socketId] && (
                                            <span key={reactions[video.socketId].id} className={styles.floatingReaction}>
                                                {reactions[video.socketId].emoji}
                                            </span>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className={styles.localVideoWrapper}>
                        <video className={styles.meetUserVideo} ref={localVideoref} autoPlay muted></video>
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

                        <IconButton onClick={handleEndCall} className={styles.endCallBtn}>
                            <CallEndIcon />
                        </IconButton>
                    </div>

                    <Snackbar
                        open={copied}
                        autoHideDuration={2000}
                        onClose={() => setCopied(false)}
                        message="Invite link copied to clipboard!"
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
                                        return (
                                            <div className={styles.participantRow} key={id}>
                                                <div className={styles.participantInfo}>
                                                    <span className={styles.participantAvatar}>
                                                        {displayName.charAt(0)}
                                                    </span>
                                                    <span className={styles.participantName}>
                                                        {displayName}{isMe ? ' (You)' : ''}
                                                    </span>
                                                </div>
                                                {isRaised && <span title="Hand raised">✋</span>}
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
