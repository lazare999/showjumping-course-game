'use client';

import { createContext, useContext, useState } from 'react';

const GameContext = createContext();

export function GameProvider({ children }) {
  const [playerName, setPlayerName] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('fei-world-2020');

  return (
    <GameContext.Provider value={{ 
      playerName, 
      setPlayerName,
      selectedCourse,
      setSelectedCourse
    }}>
      {children}
    </GameContext.Provider>
  );
}

export const useGame = () => useContext(GameContext);
