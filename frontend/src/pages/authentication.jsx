import * as React from 'react';
import Avatar from '@mui/material/Avatar';
import Button from '@mui/material/Button';
import CssBaseline from '@mui/material/CssBaseline';
import TextField from '@mui/material/TextField';
import Paper from '@mui/material/Paper';
import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import Typography from '@mui/material/Typography';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { AuthContext } from '../contexts/AuthContext';
import { Alert, Snackbar } from '@mui/material';

const darkTheme = createTheme({
    palette: {
        mode: 'dark',
        primary: {
            main: '#f59e0b',
        },
        background: {
            default: '#0b1120',
            paper: '#111827',
        },
    },
    typography: {
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    },
    shape: {
        borderRadius: 12,
    },
});

export default function Authentication() {
    const [username, setUsername] = React.useState("");
    const [password, setPassword] = React.useState("");
    const [name, setName] = React.useState("");
    const [error, setError] = React.useState("");
    const [message, setMessage] = React.useState("");
    const [formState, setFormState] = React.useState(0);
    const [open, setOpen] = React.useState(false);

    const { handleRegister, handleLogin } = React.useContext(AuthContext);

    const handleAuth = async (e) => {
        if (e) e.preventDefault();
        setError("");
        try {
            if (formState === 0) {
                await handleLogin(username, password);
            }
            if (formState === 1) {
                let result = await handleRegister(name, username, password);
                setUsername("");
                setName("");
                setMessage(result);
                setOpen(true);
                setError("");
                setFormState(0);
                setPassword("");
            }
        } catch (err) {
            let errMsg = err?.response?.data?.message || err.message || "Something went wrong";
            setError(errMsg);
        }
    };

    return (
        <ThemeProvider theme={darkTheme}>
            <Grid container component="main" sx={{ minHeight: '100vh' }}>
                <CssBaseline />
                <Grid
                    item
                    xs={false}
                    sm={5}
                    md={7}
                    sx={{
                        position: 'relative',
                        backgroundImage: 'url(https://picsum.photos/1600/900)',
                        backgroundRepeat: 'no-repeat',
                        backgroundColor: '#0b1120',
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        display: { xs: 'none', sm: 'flex' },
                        alignItems: 'flex-end',
                        p: 5,
                        '&::before': {
                            content: '""',
                            position: 'absolute',
                            inset: 0,
                            background: 'linear-gradient(180deg, rgba(11,17,32,0.25) 0%, rgba(11,17,32,0.88) 100%)',
                        },
                    }}
                >
                    <Box sx={{ position: 'relative', zIndex: 1, maxWidth: 480 }}>
                        <Typography variant="h4" fontWeight={800} gutterBottom sx={{ color: '#fff' }}>
                            MeetFlow
                        </Typography>
                        <Typography variant="body1" sx={{ color: 'rgba(248, 250, 252, 0.82)', lineHeight: 1.6 }}>
                            Seamless peer-to-peer video calls, screen sharing, and live chat built for teams and friends.
                        </Typography>
                    </Box>
                </Grid>

                <Grid
                    item
                    xs={12}
                    sm={7}
                    md={5}
                    component={Paper}
                    elevation={0}
                    square
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'radial-gradient(circle at top right, #1e1b4b 0%, #0b1120 65%)',
                    }}
                >
                    <Box
                        sx={{
                            width: '100%',
                            maxWidth: 420,
                            mx: 3,
                            p: 4,
                            borderRadius: 3,
                            bgcolor: 'rgba(17, 24, 39, 0.85)',
                            border: '1px solid rgba(255, 255, 255, 0.1)',
                            boxShadow: '0 24px 48px rgba(0, 0, 0, 0.45)',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                        }}
                    >
                        <Avatar sx={{ mb: 1.5, bgcolor: '#f59e0b', color: '#0b1120' }}>
                            <LockOutlinedIcon />
                        </Avatar>

                        <Typography component="h1" variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>
                            {formState === 0 ? "Welcome back" : "Create your account"}
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                            {formState === 0 ? "Sign in to start or join a meeting" : "Register to save your meeting history"}
                        </Typography>

                        <Box
                            sx={{
                                display: 'grid',
                                gridTemplateColumns: '1fr 1fr',
                                gap: 1,
                                width: '100%',
                                p: 0.5,
                                borderRadius: 2,
                                bgcolor: 'rgba(255, 255, 255, 0.05)',
                                mb: 2,
                            }}
                        >
                            <Button
                                variant={formState === 0 ? "contained" : "text"}
                                onClick={() => { setFormState(0); setError(""); }}
                                sx={{ fontWeight: 600, color: formState === 0 ? '#0b1120' : '#cbd5e1' }}
                            >
                                Sign In
                            </Button>
                            <Button
                                variant={formState === 1 ? "contained" : "text"}
                                onClick={() => { setFormState(1); setError(""); }}
                                sx={{ fontWeight: 600, color: formState === 1 ? '#0b1120' : '#cbd5e1' }}
                            >
                                Sign Up
                            </Button>
                        </Box>

                        <Box component="form" onSubmit={handleAuth} noValidate sx={{ width: '100%' }}>
                            {formState === 1 && (
                                <TextField
                                    margin="normal"
                                    required
                                    fullWidth
                                    id="name"
                                    label="Full Name"
                                    name="name"
                                    value={name}
                                    autoFocus
                                    onChange={(e) => setName(e.target.value)}
                                />
                            )}

                            <TextField
                                margin="normal"
                                required
                                fullWidth
                                id="username"
                                label="Username"
                                name="username"
                                value={username}
                                autoFocus={formState === 0}
                                onChange={(e) => setUsername(e.target.value)}
                            />
                            <TextField
                                margin="normal"
                                required
                                fullWidth
                                name="password"
                                label="Password"
                                value={password}
                                type="password"
                                onChange={(e) => setPassword(e.target.value)}
                                id="password"
                            />

                            {error && (
                                <Alert severity="error" sx={{ mt: 2 }}>
                                    {error}
                                </Alert>
                            )}

                            <Button
                                type="submit"
                                fullWidth
                                variant="contained"
                                size="large"
                                sx={{
                                    mt: 3,
                                    mb: 1,
                                    py: 1.3,
                                    fontWeight: 700,
                                    color: '#0b1120',
                                }}
                            >
                                {formState === 0 ? "Sign In" : "Create Account"}
                            </Button>
                        </Box>
                    </Box>
                </Grid>
            </Grid>

            <Snackbar
                open={open}
                autoHideDuration={4000}
                onClose={() => setOpen(false)}
                message={message}
            />
        </ThemeProvider>
    );
}
