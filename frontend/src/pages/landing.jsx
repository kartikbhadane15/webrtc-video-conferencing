import React from 'react'
import "../App.css"
import { Link, useNavigate } from 'react-router-dom'

export default function LandingPage() {
    const router = useNavigate();

    return (
        <div className='landingPageContainer'>
            <nav>
                <div className='navHeader'>
                    <span className='brandBadge'>M</span>
                    <h2>MeetFlow</h2>
                </div>
                <div className='navlist'>
                    <p onClick={() => router("/aljk23")}>Join as Guest</p>
                    <p onClick={() => router("/auth")}>Register</p>
                    <div
                        className='navLoginBtn'
                        onClick={() => router("/auth")}
                        role='button'
                    >
                        <p>Login</p>
                    </div>
                </div>
            </nav>

            <div className="landingMainContainer">
                <div className="landingHeroText">
                    <div className="heroPill">Crystal-clear WebRTC Video</div>
                    <h1>
                        <span style={{ color: "#fbbf24" }}>Connect</span> with your loved ones, anywhere
                    </h1>

                    <p>
                        Start or join secure HD video meetings with real-time chat and screen sharing in one click.
                    </p>

                    <div className="heroActions">
                        <div className="heroPrimaryBtn" role='button'>
                            <Link to={"/auth"}>Get Started</Link>
                        </div>
                        <button
                            className="heroSecondaryBtn"
                            onClick={() => router("/aljk23")}
                        >
                            Join as Guest
                        </button>
                    </div>
                </div>

                <div className="landingHeroMedia">
                    <img src="/mobile.png" alt="Video call preview" />
                </div>
            </div>
        </div>
    )
}
