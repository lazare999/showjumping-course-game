'use client';

import { useState, useEffect } from 'react';
import { useGame } from '../context/GameContext';
import { useRouter } from 'next/navigation';
import { getAllCourses } from '../utils/courseLoader';
import '../styles/game.css';

export default function GameHome() {
  const { playerName, setPlayerName, selectedCourse, setSelectedCourse } = useGame();
  const router = useRouter();
  const [courses, setCourses] = useState([]);

  useEffect(() => {
    const loadCourses = async () => {
      const allCourses = await getAllCourses();
      const courseList = Object.values(allCourses).map(course => ({
        id: course.id,
        name: course.name,
      }));
      setCourses(courseList);
    };
    loadCourses();
  }, []);

  const startGame = (useRandom = false) => {
    if (!playerName.trim()) {
      alert('Please enter rider name');
      return;
    }
    
    if (useRandom && courses.length > 0) {
      // Select a random course
      const randomIndex = Math.floor(Math.random() * courses.length);
      const randomCourse = courses[randomIndex];
      setSelectedCourse(randomCourse.id);
    }
    // Small delay to ensure state is updated, then navigate
    setTimeout(() => {
      router.push('/game/play');
    }, 50);
  };

  return (
    <div className="game-home">
      <h1>Showjumping Course Memory</h1>
      
      <div className="form-group">
        <label htmlFor="rider-name">Rider Name:</label>
        <input
          id="rider-name"
          type="text"
          placeholder="Enter your name"
          value={playerName}
          onChange={(e) => setPlayerName(e.target.value)}
          className="input-field"
        />
      </div>

      <div className="form-group">
        <label htmlFor="course-select">Select Course:</label>
        <select
          id="course-select"
          value={selectedCourse}
          onChange={(e) => setSelectedCourse(e.target.value)}
          className="select-field"
        >
          {courses.map((course) => (
            <option key={course.id} value={course.id}>
              {course.name}
            </option>
          ))}
        </select>
      </div>

      <div className="button-group">
        <button onClick={() => startGame(true)} className="btn-primary">
          Start with Random Course
        </button>
        <button onClick={() => startGame(false)} className="btn-primary">
          Start Selected Course
        </button>
      </div>
      
      <div style={{ 
        marginTop: '30px', 
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '10px'
      }}>
        <p style={{ 
          fontSize: '12px', 
          color: '#666',
          margin: 0,
          fontStyle: 'italic'
        }}>
          Created by Georgian Equestrian Federation
        </p>
        <img 
          src="/georgian-equestrian-federation-logo.png.jpg" 
          alt="Georgian Equestrian Federation"
          style={{ 
            height: '30px', 
            width: 'auto',
            objectFit: 'contain'
          }}
          onError={(e) => {
            console.error('Logo image failed to load');
            e.target.style.display = 'none';
          }}
        />
      </div>
    </div>
  );
}
