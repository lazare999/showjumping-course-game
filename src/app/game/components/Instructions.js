'use client';

import { useRouter } from 'next/navigation';
import '../styles/game.css';

export default function Instructions() {
  const router = useRouter();

  return (
    <div className="instructions-container">
      <h2>How to Play</h2>
      <ol>
        <li>
          <strong>Select a Course:</strong> Choose from three different FEI-style showjumping courses, each with varying difficulty levels.
        </li>
        <li>
          <strong>Enter Your Name:</strong> Enter your rider name to personalize your game experience.
        </li>
        <li>
          <strong>Memorize the Course:</strong> Study the course layout carefully. You'll see:
          <ul style={{ marginTop: '10px', marginLeft: '20px' }}>
            <li>Obstacle numbers showing the correct order</li>
            <li>Blue dashed lines indicating the route</li>
            <li>Green line marking the START</li>
            <li>Red line marking the FINISH</li>
          </ul>
        </li>
        <li>
          <strong>Start the Game:</strong> Click the START button to begin. The route preview and obstacle numbers will disappear once you cross the green START line.
        </li>
        <li>
          <strong>Follow the Course:</strong> Draw your path by moving your mouse (or finger on touch devices) to navigate through obstacles in the correct order. 
          <strong>Important:</strong> You must approach each obstacle from the correct direction (the side indicated by the green arrows during preview). Just like in real showjumping, obstacles can only be jumped from one side!
        </li>
        <li>
          <strong>Complete the Round:</strong> Navigate through all obstacles in order and cross the red FINISH line to complete a perfect round!
        </li>
        <li>
          <strong>Avoid Mistakes:</strong> 
          <ul style={{ marginTop: '10px', marginLeft: '20px' }}>
            <li>Hitting obstacles out of order will end the game</li>
            <li>Approaching obstacles from the wrong direction will end the game</li>
            <li>Finishing before completing all obstacles will end the game</li>
          </ul>
        </li>
      </ol>

      <div className="button-group" style={{ marginTop: '30px' }}>
        <button onClick={() => router.push('/game')} className="btn-primary">
          Back to Home
        </button>
      </div>
    </div>
  );
}
