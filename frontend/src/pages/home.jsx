import React, { useContext, useState } from 'react'
import withAuth from '../utils/withAuth'
import { useNavigate } from 'react-router-dom'
import "../App.css";
import { Button, TextField } from '@mui/material';
import RestoreIcon from '@mui/icons-material/Restore';
import LogoutIcon from '@mui/icons-material/Logout';
import VideoCallIcon from '@mui/icons-material/VideoCall';
import { AuthContext } from '../contexts/AuthContext';
import { createTheme, ThemeProvider } from '@mui/material/styles';

const darkTheme = createTheme({
    palette: {
        mode: 'dark',
        primary: { main: '#f59e0b' },
    },
    typography: {
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    },
});

function HomeComponent() {
    let navigate = useNavigate();
    const [meetingCode, setMeetingCode] = useState("");
    const { addToUserHistory } = useContext(AuthContext);

    let handleJoinVideoCall = async (codeOverride) => {
        const targetCode = (typeof codeOverride === 'string' ? codeOverride : meetingCode).trim();
        if (!targetCode) return;
        try {
            await addToUserHistory(targetCode);
        } catch (e) {
            console.log(e);
        }
        navigate(`/${targetCode}`);
    };

    const handleCreateRandomMeeting = () => {
        const randomCode = Math.random().toString(36).substring(2, 8);
        setMeetingCode(randomCode);
        handleJoinVideoCall(randomCode);
    };

    return (
        <ThemeProvider theme={darkTheme}>
            <div className="appShell">
                <div className="navBar">
                    <div className="navBrand" onClick={() => navigate("/home")}>
                        <span className="brandBadge">M</span>
                        <h2>MeetFlow</h2>
                    </div>

                    <div className="navActions">
                        <Button
                            startIcon={<RestoreIcon />}
                            onClick={() => navigate("/history")}
                            sx={{ color: '#e2e8f0', textTransform: 'none', fontWeight: 600 }}
                        >
                            History
                        </Button>

                        <Button
                            variant="outlined"
                            startIcon={<LogoutIcon />}
                            onClick={() => {
                                localStorage.removeItem("token");
                                navigate("/auth");
                            }}
                            sx={{
                                color: '#f8fafc',
                                borderColor: 'rgba(255,255,255,0.2)',
                                textTransform: 'none',
                                fontWeight: 600,
                                borderRadius: '10px',
                            }}
                        >
                            Logout
                        </Button>
                    </div>
                </div>

                <div className="meetContainer">
                    <div className="leftPanel">
                        <h1>
                            Quality video calls, <span style={{ color: '#fbbf24' }}>built for clarity</span>
                        </h1>
                        <p>
                            Enter a meeting code to join an existing room, or start a new instant meeting and share the link.
                        </p>

                        <div className="joinCard">
                            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                                <TextField
                                    value={meetingCode}
                                    onChange={e => setMeetingCode(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') handleJoinVideoCall();
                                    }}
                                    id="meeting-code"
                                    label="Enter Meeting Code"
                                    variant="outlined"
                                    sx={{ flex: 1, minWidth: '200px' }}
                                />
                                <Button
                                    onClick={() => handleJoinVideoCall()}
                                    variant="contained"
                                    size="large"
                                    sx={{
                                        px: 3.5,
                                        fontWeight: 700,
                                        color: '#0b1120',
                                        borderRadius: '10px',
                                    }}
                                >
                                    Join
                                </Button>
                            </div>

                            <div style={{ marginTop: '14px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <Button
                                    variant="text"
                                    startIcon={<VideoCallIcon />}
                                    onClick={handleCreateRandomMeeting}
                                    sx={{ textTransform: 'none', fontWeight: 600, color: '#fbbf24' }}
                                >
                                    Start an instant meeting
                                </Button>
                            </div>
                        </div>
                    </div>

                    <div className='rightPanel'>
                        <img src='/logo3.png' alt="Video conferencing illustration" />
                    </div>
                </div>
            </div>
        </ThemeProvider>
    )
}

export default withAuth(HomeComponent)
