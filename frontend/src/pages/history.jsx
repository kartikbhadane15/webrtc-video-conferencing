import React, { useContext, useEffect, useState } from 'react'
import { AuthContext } from '../contexts/AuthContext'
import { useNavigate } from 'react-router-dom';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import HomeIcon from '@mui/icons-material/Home';
import VideoCallIcon from '@mui/icons-material/VideoCall';
import { Box, CardActions, Container, Grid } from '@mui/material';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import "../App.css";

const darkTheme = createTheme({
    palette: {
        mode: 'dark',
        primary: { main: '#f59e0b' },
    },
    typography: {
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    },
});

export default function History() {
    const { getHistoryOfUser } = useContext(AuthContext);
    const [meetings, setMeetings] = useState([]);
    const routeTo = useNavigate();

    useEffect(() => {
        const fetchHistory = async () => {
            try {
                const history = await getHistoryOfUser();
                setMeetings(Array.isArray(history) ? history : []);
            } catch {
                setMeetings([]);
            }
        }
        fetchHistory();
    }, [])

    let formatDate = (dateString) => {
        const date = new Date(dateString);
        const day = date.getDate().toString().padStart(2, "0");
        const month = (date.getMonth() + 1).toString().padStart(2, "0")
        const year = date.getFullYear();
        return `${day}/${month}/${year}`
    }

    return (
        <ThemeProvider theme={darkTheme}>
            <div className="appShell">
                <div className="navBar">
                    <div className="navBrand" onClick={() => routeTo("/home")}>
                        <span className="brandBadge">M</span>
                        <h2>MeetFlow</h2>
                    </div>

                    <Button
                        variant="outlined"
                        startIcon={<HomeIcon />}
                        onClick={() => routeTo("/home")}
                        sx={{
                            color: '#f8fafc',
                            borderColor: 'rgba(255,255,255,0.2)',
                            textTransform: 'none',
                            fontWeight: 600,
                            borderRadius: '10px',
                        }}
                    >
                        Back to Home
                    </Button>
                </div>

                <Container maxWidth="lg" sx={{ py: 5 }}>
                    <Typography variant="h4" fontWeight={800} sx={{ mb: 1 }}>
                        Meeting History
                    </Typography>
                    <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
                        Rejoin any of your previous rooms with one click.
                    </Typography>

                    {meetings.length !== 0 ? (
                        <Grid container spacing={2.5}>
                            {meetings.map((e, i) => (
                                <Grid item xs={12} sm={6} md={4} key={e._id || i}>
                                    <Card
                                        variant="outlined"
                                        sx={{
                                            bgcolor: 'rgba(17, 24, 39, 0.85)',
                                            borderColor: 'rgba(255, 255, 255, 0.1)',
                                            borderRadius: 3,
                                            transition: 'transform 0.2s ease, border-color 0.2s ease',
                                            '&:hover': {
                                                transform: 'translateY(-3px)',
                                                borderColor: 'rgba(245, 158, 11, 0.5)',
                                            },
                                        }}
                                    >
                                        <CardContent>
                                            <Typography variant="overline" color="primary" fontWeight={700}>
                                                Room Code
                                            </Typography>
                                            <Typography variant="h6" fontWeight={700} gutterBottom>
                                                {e.meetingCode}
                                            </Typography>
                                            <Typography variant="body2" color="text.secondary">
                                                Joined on {formatDate(e.date)}
                                            </Typography>
                                        </CardContent>
                                        <CardActions sx={{ px: 2, pb: 2 }}>
                                            <Button
                                                size="small"
                                                variant="contained"
                                                startIcon={<VideoCallIcon />}
                                                onClick={() => routeTo(`/${e.meetingCode}`)}
                                                sx={{ color: '#0b1120', fontWeight: 700, borderRadius: 2 }}
                                            >
                                                Rejoin
                                            </Button>
                                        </CardActions>
                                    </Card>
                                </Grid>
                            ))}
                        </Grid>
                    ) : (
                        <Box
                            sx={{
                                textAlign: 'center',
                                py: 8,
                                px: 3,
                                borderRadius: 3,
                                bgcolor: 'rgba(17, 24, 39, 0.6)',
                                border: '1px dashed rgba(255, 255, 255, 0.15)',
                            }}
                        >
                            <Typography variant="h6" fontWeight={600} gutterBottom>
                                No meetings yet
                            </Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                                Join or create a meeting from the home page to see it here.
                            </Typography>
                            <Button
                                variant="contained"
                                onClick={() => routeTo("/home")}
                                sx={{ color: '#0b1120', fontWeight: 700 }}
                            >
                                Go to Home
                            </Button>
                        </Box>
                    )}
                </Container>
            </div>
        </ThemeProvider>
    )
}
