'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { saveCustomCourse, exportCourseAsJSON, getAllCoursesAdmin } from '../utils/courseLoader';
import '../styles/game.css';

const ARENA_WIDTH = 800;
const ARENA_HEIGHT = 500;

export default function CourseBuilder({ courseId, onSave, onCancel }) {
  const router = useRouter();
  const svgRef = useRef(null);
  const [obstacles, setObstacles] = useState([]);
  const [selectedObstacleType, setSelectedObstacleType] = useState('vertical');
  const [selectedObstacle, setSelectedObstacle] = useState(null);
  const [isPlacingStart, setIsPlacingStart] = useState(false);
  const [isPlacingFinish, setIsPlacingFinish] = useState(false);
  const [startLine, setStartLine] = useState(null);
  const [finishLine, setFinishLine] = useState(null);
  const [courseName, setCourseName] = useState('');
  const [isRotating, setIsRotating] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [dragStartPos, setDragStartPos] = useState(null);
  const [hasDragged, setHasDragged] = useState(false);
  const [previewPosition, setPreviewPosition] = useState(null);
  const [previewAngle, setPreviewAngle] = useState(0);
  const [isCombinationMode, setIsCombinationMode] = useState(false);
  const [currentCombinationNumber, setCurrentCombinationNumber] = useState(null);
  const [path, setPath] = useState([]);
  const [isDrawingPath, setIsDrawingPath] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasCrossedStart, setHasCrossedStart] = useState(false);
  const [hasCrossedFinish, setHasCrossedFinish] = useState(false);
  const [loading, setLoading] = useState(false);
  const [editingCourseId, setEditingCourseId] = useState(courseId);

  // Load course data when editing
  useEffect(() => {
    const loadCourse = async () => {
      if (!courseId) return;
      
      setLoading(true);
      try {
        const allCourses = await getAllCoursesAdmin();
        const course = allCourses[courseId];
        
        if (course) {
          setEditingCourseId(course.id);
          setCourseName(course.name || '');
          setObstacles(course.obstacles || []);
          setStartLine(course.startLine || null);
          setFinishLine(course.finishLine || null);
          setPath([]); // Don't load path, it's generated
        }
      } catch (error) {
        console.error('Error loading course:', error);
        alert('Failed to load course');
      } finally {
        setLoading(false);
      }
    };

    loadCourse();
  }, [courseId]);

  // Show loading state
  if (loading) {
    return <div style={{ padding: '20px', textAlign: 'center' }}>Loading course...</div>;
  }

  // Check if point crosses a line (check distance to the center of the line)
  const crossesLine = (x, y, line) => {
    if (!line) return false;
    // Check distance to the center of the line
    const centerX = (line.x1 + line.x2) / 2;
    const centerY = (line.y1 + line.y2) / 2;
    const dist = Math.sqrt((x - centerX) ** 2 + (y - centerY) ** 2);
    return dist < 18; // Within 18 pixels of the center
  };

  // Convert path array to SVG path string with smooth quadratic curves
  const convertPathToSVG = () => {
    if (path.length === 0) return '';

    // Simplify path by sampling points (reduce noise)
    const simplifyPath = (points, tolerance = 2) => {
      if (points.length < 3) return points;
      const simplified = [points[0]];
      
      for (let i = 1; i < points.length - 1; i++) {
        const prev = points[i - 1];
        const curr = points[i];
        const next = points[i + 1];
        
        // Calculate distance from current point to line between prev and next
        const dx = next.x - prev.x;
        const dy = next.y - prev.y;
        const length = Math.sqrt(dx * dx + dy * dy);
        
        if (length > 0) {
          const dist = Math.abs((dy * curr.x - dx * curr.y + next.x * prev.y - next.y * prev.x) / length);
          if (dist > tolerance || i % 3 === 0) {
            simplified.push(curr);
          }
        }
      }
      simplified.push(points[points.length - 1]);
      return simplified;
    };

    const simplified = simplifyPath(path);
    if (simplified.length < 2) return `M ${path[0].x} ${path[0].y}`;

    // Start with Move command
    let svgPath = `M ${simplified[0].x} ${simplified[0].y}\n`;

    // Create smooth quadratic curves
    for (let i = 1; i < simplified.length; i++) {
      const prev = simplified[i - 1];
      const curr = simplified[i];
      
      if (i === 1) {
        // First segment - simple line or curve
        if (simplified.length > 2) {
          const next = simplified[i + 1];
          const cpX = curr.x - (next.x - prev.x) * 0.3;
          const cpY = curr.y - (next.y - prev.y) * 0.3;
          svgPath += `Q ${cpX} ${cpY} ${curr.x} ${curr.y}\n`;
        } else {
          svgPath += `L ${curr.x} ${curr.y}\n`;
        }
      } else if (i < simplified.length - 1) {
        // Middle segments - use control point based on direction
        const next = simplified[i + 1];
        const dx = (next.x - prev.x) * 0.4;
        const dy = (next.y - prev.y) * 0.4;
        const cpX = curr.x - dx;
        const cpY = curr.y - dy;
        svgPath += `Q ${cpX} ${cpY} ${curr.x} ${curr.y}\n`;
      } else {
        // Last segment
        const prevPrev = simplified[i - 2];
        const dx = (curr.x - prevPrev.x) * 0.3;
        const dy = (curr.y - prevPrev.y) * 0.3;
        const cpX = prev.x + dx;
        const cpY = prev.y + dy;
        svgPath += `Q ${cpX} ${cpY} ${curr.x} ${curr.y}\n`;
      }
    }

    return svgPath.trim();
  };

  // Get next combination number based on existing obstacles
  const getNextCombinationNumber = () => {
    const allNumbers = obstacles
      .map(obs => {
        const idStr = String(obs.id);
        // Check if it's a combination ID (e.g., '4a', '5b')
        const match = idStr.match(/^(\d+)[a-z]$/i);
        return match ? parseInt(match[1]) : (typeof obs.id === 'number' ? obs.id : null);
      })
      .filter(n => n !== null);
    
    if (allNumbers.length === 0) return 1;
    const maxNumber = Math.max(...allNumbers);
    
    // Check if there's a combination with this number
    const hasCombination = obstacles.some(obs => {
      const idStr = String(obs.id);
      return /^\d+[a-z]$/i.test(idStr) && parseInt(idStr.match(/^(\d+)/)[1]) === maxNumber;
    });
    
    // If max number has a combination, return next number
    // Otherwise, return max number (will create combination at that number)
    return hasCombination ? maxNumber + 1 : maxNumber;
  };

  // Save custom course
  const saveCourse = async () => {
    if (!courseName.trim()) {
      alert('Please enter a course name');
      return;
    }

    if (obstacles.length === 0) {
      alert('Please add at least one obstacle');
      return;
    }

    if (!startLine || !finishLine) {
      alert('Please set both start and finish lines');
      return;
    }

    // Note: We allow saving even if in combination mode - user can come back and finish later

    // Generate route path - use drawn path if available, otherwise auto-generate
    const routePath = path.length > 0 ? convertPathToSVG() : generateRoutePath();

    // Sort obstacles to maintain order, but preserve combination IDs
    const sortedObstacles = [...obstacles].sort((a, b) => {
      // Extract numeric part for sorting
      const aNum = typeof a.id === 'number' ? a.id : parseInt(String(a.id).match(/^(\d+)/)?.[1] || '0');
      const bNum = typeof b.id === 'number' ? b.id : parseInt(String(b.id).match(/^(\d+)/)?.[1] || '0');
      if (aNum !== bNum) return aNum - bNum;
      
      // If same number, combination letters come after (a before b, etc.)
      const aLetter = String(a.id).match(/[a-z]$/i)?.[0] || '';
      const bLetter = String(b.id).match(/[a-z]$/i)?.[0] || '';
      if (aLetter && bLetter) return aLetter.localeCompare(bLetter);
      return 0;
    });

    // Use jumpDirection from obstacle if set, otherwise calculate it
    const obstaclesWithDirections = sortedObstacles.map((obs, idx) => {
      // If jumpDirection is already set on the obstacle, use it; otherwise calculate
      const jumpDir = obs.jumpDirection || calculateJumpDirection(obs, sortedObstacles, idx);
      return {
        ...obs,
        jumpDirection: jumpDir,
      };
    });

    // Build correctOrder array (preserve combination IDs)
    const correctOrder = sortedObstacles.map(obs => obs.id);

    const customCourse = {
      id: editingCourseId || `custom-${Date.now()}`, // Use existing ID if editing, otherwise create new
      name: courseName.trim(),
      isActive: true, // Default to active
      arena: {
        width: ARENA_WIDTH,
        height: ARENA_HEIGHT,
      },
      startLine,
      finishLine,
      obstacles: obstaclesWithDirections,
      routePath,
      correctOrder,
    };

    // Save via API
    const success = await saveCustomCourse(customCourse);
    if (!success) {
      alert('Failed to save course');
      return;
    }
    
    // Export as JSON file for backup
    exportCourseAsJSON(customCourse);

    alert('Course saved successfully!');
    if (onSave) {
      onSave();
    } else {
      router.push('/game');
    }
  };

  // Calculate jump direction based on obstacle position and angle
  const calculateJumpDirection = (obs, allObstacles, index) => {
    if (index === 0 && startLine) {
      // First obstacle - approach from start
      const startMidX = (startLine.x1 + startLine.x2) / 2;
      const startMidY = (startLine.y1 + startLine.y2) / 2;
      const dx = obs.x - startMidX;
      const dy = obs.y - startMidY;
      const angle = Math.atan2(-dy, dx) * 180 / Math.PI;
      return angleToDirection(angle);
    } else if (index > 0) {
      // Approach from previous obstacle
      const prevObs = allObstacles[index - 1];
      const dx = obs.x - prevObs.x;
      const dy = obs.y - prevObs.y;
      const angle = Math.atan2(-dy, dx) * 180 / Math.PI;
      return angleToDirection(angle);
    }
    return 'E'; // Default
  };

  const angleToDirection = (angle) => {
    // Normalize angle to 0-360
    // Angle is from Math.atan2(-dy, dx), so:
    // E = 0°, NE = 45°, N = 90°, NW = 135°, W = 180°, SW = 225°, S = 270°, SE = 315°
    let normalized = ((angle % 360) + 360) % 360;
    
    // 16-point compass: each direction is 22.5° wide
    if (normalized >= 348.75 || normalized < 11.25) return 'E';
    if (normalized >= 11.25 && normalized < 33.75) return 'ENE';
    if (normalized >= 33.75 && normalized < 56.25) return 'NE';
    if (normalized >= 56.25 && normalized < 78.75) return 'NNE';
    if (normalized >= 78.75 && normalized < 101.25) return 'N';
    if (normalized >= 101.25 && normalized < 123.75) return 'NNW';
    if (normalized >= 123.75 && normalized < 146.25) return 'NW';
    if (normalized >= 146.25 && normalized < 168.75) return 'WNW';
    if (normalized >= 168.75 && normalized < 191.25) return 'W';
    if (normalized >= 191.25 && normalized < 213.75) return 'WSW';
    if (normalized >= 213.75 && normalized < 236.25) return 'SW';
    if (normalized >= 236.25 && normalized < 258.75) return 'SSW';
    if (normalized >= 258.75 && normalized < 281.25) return 'S';
    if (normalized >= 281.25 && normalized < 303.75) return 'SSE';
    if (normalized >= 303.75 && normalized < 326.25) return 'SE';
    if (normalized >= 326.25 && normalized < 348.75) return 'ESE';
    return 'E';
  };

  const directionToAngle = {
    'N': 90, 'S': 270, 'E': 0, 'W': 180,
    'NE': 45, 'NW': 135, 'SE': 315, 'SW': 225,
    'NNE': 67.5, 'ENE': 22.5, 'ESE': 337.5, 'SSE': 292.5,
    'SSW': 247.5, 'WSW': 202.5, 'WNW': 157.5, 'NNW': 112.5
  };

  // Generate a simple route path connecting obstacles
  const generateRoutePath = () => {
    if (obstacles.length === 0) return '';
    
    let path = '';
    
    // Start from start line
    if (startLine) {
      const startMidX = (startLine.x1 + startLine.x2) / 2;
      const startMidY = (startLine.y1 + startLine.y2) / 2;
      path += `M ${startMidX} ${startMidY}\n`;
    }
    
    // Connect obstacles with smooth curves
    obstacles.forEach((obs, idx) => {
      if (idx === 0) {
        path += `L ${obs.x} ${obs.y}\n`;
      } else {
        const prevObs = obstacles[idx - 1];
        const midX = (prevObs.x + obs.x) / 2;
        const midY = (prevObs.y + obs.y) / 2;
        path += `Q ${midX} ${midY} ${obs.x} ${obs.y}\n`;
      }
    });
    
    // End at finish line
    if (finishLine) {
      const finishMidX = (finishLine.x1 + finishLine.x2) / 2;
      const finishMidY = (finishLine.y1 + finishLine.y2) / 2;
      const lastObs = obstacles[obstacles.length - 1];
      const midX = (lastObs.x + finishMidX) / 2;
      const midY = (lastObs.y + finishMidY) / 2;
      path += `Q ${midX} ${midY} ${finishMidX} ${finishMidY}\n`;
    }
    
    return path.trim();
  };

  const handleArenaClick = (e) => {
    if (!svgRef.current || isRotating) {
      e?.stopPropagation();
      return;
    }

    // Handle path drawing
    if (isDrawingPath) {
      // In drawing mode, don't place obstacles
      return;
    }
    
    const rect = svgRef.current.getBoundingClientRect();
    const clientX = e.clientX || (e.touches && e.touches[0]?.clientX) || 0;
    const clientY = e.clientY || (e.touches && e.touches[0]?.clientY) || 0;
    
    // Convert screen coordinates to SVG coordinates accounting for scaling
    const scaleX = ARENA_WIDTH / rect.width;
    const scaleY = ARENA_HEIGHT / rect.height;
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;

    // Check if clicking on rotation handle or selected obstacle
    if (selectedObstacle) {
      const handleX = selectedObstacle.x + Math.cos(selectedObstacle.angle * Math.PI / 180) * 45;
      const handleY = selectedObstacle.y + Math.sin(selectedObstacle.angle * Math.PI / 180) * 45;
      const distToHandle = Math.sqrt((handleX - x) ** 2 + (handleY - y) ** 2);
      if (distToHandle < 20) {
        e?.stopPropagation();
        return; // Don't place obstacle if clicking on rotation handle
      }
      
      // Check if clicking on the selected obstacle itself
      const distToSelected = Math.sqrt((selectedObstacle.x - x) ** 2 + (selectedObstacle.y - y) ** 2);
      if (distToSelected < 35) {
        e?.stopPropagation();
        return; // Don't place new obstacle if clicking on selected obstacle
      }
    }

    // Check if clicking on an existing obstacle (but not the rotation handle)
    if (!selectedObstacle || !isRotating) {
      const clickedObstacle = obstacles.find(obs => {
        const dist = Math.sqrt((obs.x - x) ** 2 + (obs.y - y) ** 2);
        return dist < 30;
      });

      if (clickedObstacle) {
        setSelectedObstacle(clickedObstacle);
        setPreviewPosition(null);
        return;
      }
    }
    
    // Deselect if clicking empty space (but not when placing start/finish)
    if (selectedObstacle && !isPlacingStart && !isPlacingFinish && !isRotating) {
      setSelectedObstacle(null);
    }

    // Place start line
    if (isPlacingStart) {
      if (!startLine) {
        setStartLine({ x1: x, y1: y, x2: x, y2: y - 30 });
      } else {
        setStartLine({ ...startLine, x2: x, y2: y });
        setIsPlacingStart(false);
      }
      return;
    }

    // Place finish line
    if (isPlacingFinish) {
      if (!finishLine) {
        setFinishLine({ x1: x, y1: y, x2: x, y2: y + 40 });
      } else {
        setFinishLine({ ...finishLine, x2: x, y2: y });
        setIsPlacingFinish(false);
      }
      return;
    }

    // Place obstacle (only if not clicking on existing obstacle or rotation handle)
    if (!isPlacingStart && !isPlacingFinish && !selectedObstacle && !isRotating) {
      // Double check we're not clicking on an existing obstacle
      const clickedObstacle = obstacles.find(obs => {
        const dist = Math.sqrt((obs.x - x) ** 2 + (obs.y - y) ** 2);
        return dist < 30;
      });
      
      if (!clickedObstacle) {
        let newObstacleId;
        
        if (isCombinationMode) {
          // In combination mode, assign combination IDs
          if (currentCombinationNumber === null) {
            // Start a new combination
            const combNum = getNextCombinationNumber();
            setCurrentCombinationNumber(combNum);
            newObstacleId = `${combNum}a`;
          } else {
            // Add to current combination - count existing obstacles with this combination number
            const existingInComb = obstacles.filter(obs => {
              const idStr = String(obs.id);
              const match = idStr.match(/^(\d+)/);
              return match && parseInt(match[1]) === currentCombinationNumber;
            }).length;
            const letter = String.fromCharCode(97 + existingInComb); // 'a', 'b', 'c', etc.
            newObstacleId = `${currentCombinationNumber}${letter}`;
          }
        } else {
          // Normal mode - assign sequential numbers
          // Find the highest number used (including combination numbers)
          const allNumbers = obstacles
            .map(obs => {
              const idStr = String(obs.id);
              const match = idStr.match(/^(\d+)/);
              return match ? parseInt(match[1]) : 0;
            })
            .filter(n => n > 0);
          const maxNumber = allNumbers.length > 0 ? Math.max(...allNumbers) : 0;
          
          // Check if maxNumber is used in a combination - if so, use next number
          const hasCombinationAtMax = obstacles.some(obs => {
            const idStr = String(obs.id);
            return /^\d+[a-z]$/i.test(idStr) && parseInt(idStr.match(/^(\d+)/)[1]) === maxNumber;
          });
          newObstacleId = hasCombinationAtMax ? maxNumber + 1 : maxNumber + 1;
        }
        
        // Automatically calculate approach direction based on obstacle position
        let approachAngle = 0; // Default to East
        let obstacleAngle = 0; // Default angle
        
        if (obstacles.length > 0) {
          // Calculate from last obstacle
          const lastObs = obstacles[obstacles.length - 1];
          const dx = x - lastObs.x;
          const dy = y - lastObs.y;
          approachAngle = Math.atan2(-dy, dx) * 180 / Math.PI;
        } else if (startLine) {
          // Calculate from start line
          const startMidX = (startLine.x1 + startLine.x2) / 2;
          const startMidY = (startLine.y1 + startLine.y2) / 2;
          const dx = x - startMidX;
          const dy = y - startMidY;
          approachAngle = Math.atan2(-dy, dx) * 180 / Math.PI;
        }
        
        // Obstacle should face perpendicular to approach direction (rider approaches, obstacle faces them)
        // If rider approaches from East (0°), obstacle should face North (90°) or South (-90°)
        // We'll use the perpendicular that makes sense (90° offset)
        obstacleAngle = approachAngle + 90;
        
        // Normalize angle to -180 to 180
        while (obstacleAngle > 180) obstacleAngle -= 360;
        while (obstacleAngle < -180) obstacleAngle += 360;
        
        // jumpDirection is the direction rider approaches FROM
        const initialJumpDirection = angleToDirection(approachAngle);

        const newObstacle = {
          id: newObstacleId,
          x,
          y,
          type: selectedObstacleType,
          angle: Math.round(obstacleAngle),
          jumpDirection: initialJumpDirection,
        };
        setObstacles([...obstacles, newObstacle]);
        setSelectedObstacle(newObstacle);
        setPreviewPosition(null);
      }
    }
  };

  const handleAngleChange = (e) => {
    if (!selectedObstacle) return;
    const newAngle = parseFloat(e.target.value);
    // When changing obstacle angle, calculate approach direction (rider approaches from perpendicular)
    // If obstacle faces at angle, rider approaches from angle - 90
    const approachAngle = newAngle - 90;
    const normalizedApproach = ((approachAngle % 360) + 360) % 360;
    const newJumpDirection = angleToDirection(normalizedApproach);
    
    setObstacles(obstacles.map(obs =>
      obs.id === selectedObstacle.id ? { ...obs, angle: newAngle, jumpDirection: newJumpDirection } : obs
    ));
    setSelectedObstacle({ ...selectedObstacle, angle: newAngle, jumpDirection: newJumpDirection });
  };

  const handleJumpDirectionChange = (e) => {
    if (!selectedObstacle) return;
    const newJumpDirection = e.target.value;
    setObstacles(obstacles.map(obs =>
      obs.id === selectedObstacle.id ? { ...obs, jumpDirection: newJumpDirection } : obs
    ));
    setSelectedObstacle({ ...selectedObstacle, jumpDirection: newJumpDirection });
  };

  const handleMouseMove = (e) => {
    if (!svgRef.current) return;
    
    const rect = svgRef.current.getBoundingClientRect();
    const clientX = e.clientX || (e.touches && e.touches[0]?.clientX) || 0;
    const clientY = e.clientY || (e.touches && e.touches[0]?.clientY) || 0;
    
    // Convert screen coordinates to SVG coordinates accounting for scaling
    const scaleX = ARENA_WIDTH / rect.width;
    const scaleY = ARENA_HEIGHT / rect.height;
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;
    
    // Handle dragging obstacle
    if (dragStartPos && selectedObstacle && !isRotating) {
      // Check if mouse moved enough to start dragging (threshold of 5 pixels)
      const dx = x - dragStartPos.x;
      const dy = y - dragStartPos.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      
      if (distance > 5 && !isDragging) {
        setIsDragging(true);
        setHasDragged(true);
      }
      
      if (isDragging || distance > 5) {
        const newX = Math.max(25, Math.min(ARENA_WIDTH - 25, x - dragOffset.x));
        const newY = Math.max(25, Math.min(ARENA_HEIGHT - 25, y - dragOffset.y));
        
        setObstacles(obstacles.map(obs =>
          obs.id === selectedObstacle.id ? { ...obs, x: newX, y: newY } : obs
        ));
        setSelectedObstacle({ ...selectedObstacle, x: newX, y: newY });
        return;
      }
    }
    
    // Handle rotation
    if (isRotating && selectedObstacle) {
      const dx = x - selectedObstacle.x;
      const dy = y - selectedObstacle.y;
      const angle = Math.atan2(dy, dx) * 180 / Math.PI;
      
      const newAngle = Math.round(angle);
      // When rotating obstacle, calculate approach direction (rider approaches from perpendicular)
      // If obstacle faces at angle, rider approaches from angle - 90
      const approachAngle = newAngle - 90;
      const normalizedApproach = ((approachAngle % 360) + 360) % 360;
      const newJumpDirection = angleToDirection(normalizedApproach);
      
      setObstacles(obstacles.map(obs =>
        obs.id === selectedObstacle.id ? { ...obs, angle: newAngle, jumpDirection: newJumpDirection } : obs
      ));
      setSelectedObstacle({ ...selectedObstacle, angle: newAngle, jumpDirection: newJumpDirection });
      return;
    }

    // Show preview when not placing start/finish and not rotating/dragging
    if (!isPlacingStart && !isPlacingFinish && !isRotating && !isDragging && !dragStartPos && !selectedObstacle) {
      setPreviewPosition({ x, y });
    } else if (!isDragging && !isRotating && !dragStartPos) {
      setPreviewPosition(null);
    }

    // Handle path drawing
    if (isDrawingPath) {
      // Check for start line crossing
      if (!hasCrossedStart && startLine && crossesLine(x, y, startLine)) {
        setHasCrossedStart(true);
        setIsDrawing(true);
        setPath([]);
        setHasCrossedFinish(false);
        return;
      }

      // Check for finish line crossing
      if (hasCrossedStart && !hasCrossedFinish && finishLine && crossesLine(x, y, finishLine)) {
        setHasCrossedFinish(true);
        setIsDrawing(false);
        return;
      }

      // Add points while drawing
      if (isDrawing) {
        setPath(prev => [...prev, { x, y }]);
      }
      return;
    }
  };

  const handleMouseUp = (e) => {
    if (isRotating || isDragging) {
      e?.stopPropagation();
    }
    setIsRotating(false);
    setIsDragging(false);
    setDragOffset({ x: 0, y: 0 });
    // Reset drag flag after a short delay to allow click to work if no drag occurred
    if (hasDragged) {
      setTimeout(() => setHasDragged(false), 100);
    } else {
      setDragStartPos(null);
      setHasDragged(false);
    }
  };

  const handleRotationHandleMouseDown = (e) => {
    e.stopPropagation();
    e.preventDefault();
    setIsRotating(true);
  };
  
  const handleObstacleClick = (e, obstacle) => {
    // Don't select if we just finished dragging
    if (hasDragged) {
      e.stopPropagation();
      return;
    }
    e.stopPropagation();
    setSelectedObstacle(obstacle);
    setPreviewPosition(null);
  };
  
  const handleObstacleDragStart = (e, obstacle) => {
    if (!svgRef.current) return;
    
    e.stopPropagation();
    
    const rect = svgRef.current.getBoundingClientRect();
    const clientX = e.clientX || (e.touches && e.touches[0]?.clientX) || 0;
    const clientY = e.clientY || (e.touches && e.touches[0]?.clientY) || 0;
    
    // Convert screen coordinates to SVG coordinates accounting for scaling
    const scaleX = ARENA_WIDTH / rect.width;
    const scaleY = ARENA_HEIGHT / rect.height;
    const mouseX = (clientX - rect.left) * scaleX;
    const mouseY = (clientY - rect.top) * scaleY;
    
    // Calculate offset from obstacle center
    const offsetX = mouseX - obstacle.x;
    const offsetY = mouseY - obstacle.y;
    
    setDragOffset({ x: offsetX, y: offsetY });
    setDragStartPos({ x: mouseX, y: mouseY }); // Store in SVG coordinates
    setHasDragged(false);
    setSelectedObstacle(obstacle);
    setPreviewPosition(null);
  };

  const deleteObstacle = (id) => {
    // Remove from obstacles
    const updatedObstacles = obstacles.filter(obs => obs.id !== id);
    setObstacles(updatedObstacles);
    
    // If we're in combination mode and deleting from current combination, check if we need to exit
    if (isCombinationMode && currentCombinationNumber) {
      const idStr = String(id);
      const match = idStr.match(/^(\d+)/);
      if (match && parseInt(match[1]) === currentCombinationNumber) {
        const remainingInComb = updatedObstacles.filter(obs => {
          const obsIdStr = String(obs.id);
          const obsMatch = obsIdStr.match(/^(\d+)/);
          return obsMatch && parseInt(obsMatch[1]) === currentCombinationNumber;
        });
        
        if (remainingInComb.length === 0) {
          // No more obstacles in this combination, reset combination state but stay in mode
          setCurrentCombinationNumber(null);
        }
      }
    }
    
    if (selectedObstacle?.id === id) {
      setSelectedObstacle(null);
    }
  };

  const finishCombination = () => {
    if (currentCombinationNumber === null) {
      // No combination started yet, just exit mode
      setIsCombinationMode(false);
      return;
    }
    
    // Check if we have at least one obstacle in this combination
    const obstaclesInComb = obstacles.filter(obs => {
      const idStr = String(obs.id);
      const match = idStr.match(/^(\d+)/);
      return match && parseInt(match[1]) === currentCombinationNumber;
    });
    
    if (obstaclesInComb.length === 0) {
      // No obstacles placed in this combination, just exit
      setIsCombinationMode(false);
      setCurrentCombinationNumber(null);
      setSelectedObstacle(null);
      return;
    }
    
    // Finish the combination
    setIsCombinationMode(false);
    setCurrentCombinationNumber(null);
    setSelectedObstacle(null);
  };

  const startCombinationMode = () => {
    if (isCombinationMode) {
      // If already in combination mode, finish the current combination
      finishCombination();
    } else {
      setIsCombinationMode(true);
      setCurrentCombinationNumber(null);
      setSelectedObstacle(null);
    }
  };

  const startPlacingStartLine = () => {
    setIsPlacingStart(true);
    setIsPlacingFinish(false);
    setStartLine(null);
  };

  const startPlacingFinishLine = () => {
    setIsPlacingFinish(true);
    setIsPlacingStart(false);
    setFinishLine(null);
  };

  // Get arrow position - always directly opposite the number (below the obstacle)
  // Arrow points in the jump direction (approach direction)
  const getArrowPosition = (obs) => {
    // Number is at y - 35 (above), so arrow should be at y + 35 (below)
    // Arrow should point in the jump direction (where rider approaches from)
    // Arrow design points upward (North), so we need to rotate it to point in jumpDirection
    const jumpDir = obs.jumpDirection || 'E';
    const compassAngle = directionToAngle[jumpDir] || 0;
    // Convert compass angle to rotation for upward-pointing arrow:
    // Arrow points up (North = 90° in compass), so rotation = compassAngle - 90°
    // This makes: E(0°)→-90°(right), N(90°)→0°(up), W(180°)→90°(left), S(270°)→180°(down)
    const arrowRotation = ((compassAngle - 90) + 360) % 360;
    return {
      x: 0,
      y: 35,
      angle: arrowRotation
    };
  };

  const renderObstacle = (obs, isPreview = false) => {
    const isSelected = selectedObstacle?.id === obs.id && !isPreview;
    const arrowInfo = getArrowPosition(obs);
    
    return (
      <g 
        key={obs.id || 'preview'} 
        onClick={(e) => !isPreview && handleObstacleClick(e, obs)}
        onPointerDown={(e) => {
          if (!isPreview) {
            // Don't start drag if clicking on rotation handle or number
            const isRotationHandle = e.target.closest('circle[data-rotation-handle]') !== null;
            const isNumber = e.target.tagName === 'text' || e.target.tagName === 'circle' && e.target.getAttribute('r') === '14';
            if (!isRotationHandle && !isNumber) {
              handleObstacleDragStart(e, obs);
            }
          }
        }}
        style={{ 
          pointerEvents: isPreview ? 'none' : 'auto',
          cursor: isSelected && !isPreview ? 'move' : 'pointer'
        }}
      >
        <g transform={`translate(${obs.x}, ${obs.y}) rotate(${obs.angle})`}>
          {obs.type === 'vertical' && (
            <>
              <line
                x1={-25}
                y1={0}
                x2={25}
                y2={0}
                stroke="#5D4037"
                strokeWidth="8"
                strokeLinecap="round"
              />
              <rect x={-28} y={-3} width="6" height="6" fill="#8D6E63" rx="1" />
              <rect x={22} y={-3} width="6" height="6" fill="#8D6E63" rx="1" />
              <ellipse cx={0} cy={4} rx={28} ry={4} fill="#9E9E9E" opacity="0.2" />
            </>
          )}
          {obs.type === 'oxer' && (
            <>
              <line
                x1={-25}
                y1={0}
                x2={25}
                y2={0}
                stroke="#5D4037"
                strokeWidth="8"
                strokeLinecap="round"
              />
              <line
                x1={-25}
                y1={12}
                x2={25}
                y2={12}
                stroke="#5D4037"
                strokeWidth="8"
                strokeLinecap="round"
              />
              <rect x={-28} y={-3} width="6" height="18" fill="#8D6E63" rx="1" />
              <rect x={22} y={-3} width="6" height="18" fill="#8D6E63" rx="1" />
              <ellipse cx={0} cy={16} rx={28} ry={5} fill="#9E9E9E" opacity="0.2" />
            </>
          )}
          {obs.type === 'liverpool' && (
            <>
              {/* Water container */}
              <rect
                x={-30}
                y={-15}
                width="60"
                height="30"
                fill="#2196F3"
                stroke="#1976D2"
                strokeWidth="3"
                rx="3"
              />
              {/* Water waves */}
              <path
                d="M -25 -10 Q -15 -5 -5 -10 Q 5 -15 15 -10 Q 25 -5 35 -10"
                stroke="#FFFFFF"
                strokeWidth="2"
                fill="none"
                opacity="0.7"
              />
              <path
                d="M -25 0 Q -15 5 -5 0 Q 5 -5 15 0 Q 25 5 35 0"
                stroke="#FFFFFF"
                strokeWidth="2"
                fill="none"
                opacity="0.7"
              />
              {/* Jump rail in middle of water */}
              <line
                x1={-25}
                y1={0}
                x2={25}
                y2={0}
                stroke="#5D4037"
                strokeWidth="6"
                strokeLinecap="round"
              />
              <ellipse cx={0} cy={10} rx={32} ry={6} fill="#9E9E9E" opacity="0.2" />
            </>
          )}
          {obs.type === 'triple-bar' && (
            <>
              {/* Three parallel bars */}
              <line
                x1={-25}
                y1={-8}
                x2={25}
                y2={-8}
                stroke="#5D4037"
                strokeWidth="6"
                strokeLinecap="round"
              />
              <line
                x1={-25}
                y1={0}
                x2={25}
                y2={0}
                stroke="#5D4037"
                strokeWidth="6"
                strokeLinecap="round"
              />
              <line
                x1={-25}
                y1={8}
                x2={25}
                y2={8}
                stroke="#5D4037"
                strokeWidth="6"
                strokeLinecap="round"
              />
              {/* Support posts */}
              <rect x={-28} y={-11} width="6" height="22" fill="#8D6E63" rx="1" />
              <rect x={22} y={-11} width="6" height="22" fill="#8D6E63" rx="1" />
              <ellipse cx={0} cy={15} rx={28} ry={4} fill="#9E9E9E" opacity="0.2" />
            </>
          )}
          {obs.type === 'wall' && (
            <>
              {/* Wall base */}
              <rect
                x={-25}
                y={-8}
                width="50"
                height="16"
                fill="#8D6E63"
                stroke="#5D4037"
                strokeWidth="2"
                rx="1"
              />
              {/* Wall top coping */}
              <rect
                x={-27}
                y={-10}
                width="54"
                height="4"
                fill="#A1887F"
                rx="1"
              />
              {/* Wall texture lines */}
              <line x1={-20} y1={-6} x2={-20} y2={6} stroke="#6D4C41" strokeWidth="1" opacity="0.3" />
              <line x1={-10} y1={-6} x2={-10} y2={6} stroke="#6D4C41" strokeWidth="1" opacity="0.3" />
              <line x1={0} y1={-6} x2={0} y2={6} stroke="#6D4C41" strokeWidth="1" opacity="0.3" />
              <line x1={10} y1={-6} x2={10} y2={6} stroke="#6D4C41" strokeWidth="1" opacity="0.3" />
              <line x1={20} y1={-6} x2={20} y2={6} stroke="#6D4C41" strokeWidth="1" opacity="0.3" />
              <ellipse cx={0} cy={10} rx={30} ry={6} fill="#9E9E9E" opacity="0.2" />
            </>
          )}
        </g>
        
        {/* Selection indicator */}
        {isSelected && (
          <>
            <circle
              cx={obs.x}
              cy={obs.y}
              r="35"
              fill="none"
              stroke="#0275d8"
              strokeWidth="3"
              strokeDasharray="5,5"
            />
            {/* Rotation handle */}
            <circle
              data-rotation-handle="true"
              cx={obs.x + Math.cos(obs.angle * Math.PI / 180) * 45}
              cy={obs.y + Math.sin(obs.angle * Math.PI / 180) * 45}
              r="10"
              fill="#0275d8"
              stroke="#fff"
              strokeWidth="2"
              style={{ cursor: isRotating ? 'grabbing' : 'grab', pointerEvents: 'all' }}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                handleRotationHandleMouseDown(e);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                handleMouseUp(e);
              }}
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
              }}
            />
            {/* Line from obstacle to handle */}
            <line
              x1={obs.x}
              y1={obs.y}
              x2={obs.x + Math.cos(obs.angle * Math.PI / 180) * 45}
              y2={obs.y + Math.sin(obs.angle * Math.PI / 180) * 45}
              stroke="#0275d8"
              strokeWidth="2"
              strokeDasharray="3,3"
              opacity="0.5"
            />
          </>
        )}
        
        {/* Obstacle number */}
        {!isPreview && (
          <>
            <circle
              cx={obs.x}
              cy={obs.y - 35}
              r="14"
              fill="#FFFFFF"
              stroke={String(obs.id).match(/[a-z]$/i) ? "#FF6B35" : "#1976D2"}
              strokeWidth="2"
            />
            <text
              x={obs.x}
              y={obs.y - 30}
              textAnchor="middle"
              fontSize="18"
              fontWeight="bold"
              fill={String(obs.id).match(/[a-z]$/i) ? "#FF6B35" : "#1976D2"}
            >
              {obs.id}
            </text>
          </>
        )}

        {/* Direction arrow - always directly opposite the number, points in jump direction (approach direction) */}
        {arrowInfo && (
          <g 
            transform={`translate(${obs.x}, ${obs.y})`}
          >
            <g transform={`translate(${arrowInfo.x}, ${arrowInfo.y}) rotate(${arrowInfo.angle})`}>
              {/* Improved arrow design - modern chevron style */}
              <path
                d="M 0,-18 L -6,-8 L -2,-8 L -2,0 L 2,0 L 2,-8 L 6,-8 Z"
                fill="#1976D2"
                stroke="#0d47a1"
                strokeWidth="1"
                strokeLinejoin="round"
                style={{ cursor: 'default', pointerEvents: 'none' }}
              />
              {/* Arrow shaft */}
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="-8"
                stroke="#1976D2"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </g>
          </g>
        )}
      </g>
    );
  };
  
  const renderPreviewObstacle = () => {
    if (!previewPosition || isPlacingStart || isPlacingFinish || selectedObstacle) return null;
    
    // Calculate jump direction for preview
    let approachAngle = 0;
    if (obstacles.length > 0) {
      const lastObs = obstacles[obstacles.length - 1];
      const dx = previewPosition.x - lastObs.x;
      const dy = previewPosition.y - lastObs.y;
      approachAngle = Math.atan2(-dy, dx) * 180 / Math.PI;
    } else if (startLine) {
      const startMidX = (startLine.x1 + startLine.x2) / 2;
      const startMidY = (startLine.y1 + startLine.y2) / 2;
      const dx = previewPosition.x - startMidX;
      const dy = previewPosition.y - startMidY;
      approachAngle = Math.atan2(-dy, dx) * 180 / Math.PI;
    }
    const jumpDirection = angleToDirection(approachAngle);
    
    const previewObs = {
      id: 'preview',
      x: previewPosition.x,
      y: previewPosition.y,
      type: selectedObstacleType,
      angle: previewAngle,
      jumpDirection,
    };
    
    return (
      <g opacity="0.6">
        {renderObstacle(previewObs, true)}
      </g>
    );
  };

  return (
    <div className="game-container">
      <div className="game-header">
        <h2>Course Builder</h2>
        <p>Create your custom showjumping course</p>
      </div>

      <div style={{ marginBottom: '20px', display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <label>Obstacle Type:</label>
          <select
            value={selectedObstacleType}
            onChange={(e) => setSelectedObstacleType(e.target.value)}
            className="select-field"
            style={{ width: 'auto', padding: '8px 12px' }}
          >
            <option value="vertical">Vertical</option>
            <option value="oxer">Oxer</option>
            <option value="liverpool">Liverpool</option>
            <option value="triple-bar">Triple Bar</option>
            <option value="wall">Wall</option>
          </select>
        </div>

        <button
          onClick={startCombinationMode}
          className={`btn-secondary ${isCombinationMode ? 'active' : ''}`}
          style={{ 
            padding: '8px 16px',
            backgroundColor: isCombinationMode ? '#FF6B35' : undefined,
            color: isCombinationMode ? 'white' : undefined
          }}
        >
          {isCombinationMode ? 'Combination Mode ON' : 'Start Combination'}
        </button>

        {isCombinationMode && currentCombinationNumber && (
          <button
            onClick={finishCombination}
            className="btn-secondary"
            style={{ padding: '8px 16px', backgroundColor: '#28a745', color: 'white' }}
          >
            Finish Combination {currentCombinationNumber}
          </button>
        )}

        <button
          onClick={startPlacingStartLine}
          className={`btn-secondary ${isPlacingStart ? 'active' : ''}`}
          style={{ padding: '8px 16px' }}
        >
          {startLine ? 'Edit Start Line' : 'Place Start Line'}
        </button>

        <button
          onClick={startPlacingFinishLine}
          className={`btn-secondary ${isPlacingFinish ? 'active' : ''}`}
          style={{ padding: '8px 16px' }}
        >
          {finishLine ? 'Edit Finish Line' : 'Place Finish Line'}
        </button>

        <button
          onClick={() => {
            setIsPlacingStart(false);
            setIsPlacingFinish(false);
            setSelectedObstacle(null);
          }}
          className="btn-secondary"
          style={{ padding: '8px 16px' }}
        >
          Place Obstacles
        </button>

        <button
          onClick={() => {
            setIsDrawingPath(!isDrawingPath);
            setPath([]);
            setIsDrawing(false);
            setHasCrossedStart(false);
            setHasCrossedFinish(false);
            setSelectedObstacle(null);
            setIsPlacingStart(false);
            setIsPlacingFinish(false);
          }}
          className={`btn-secondary ${isDrawingPath ? 'active' : ''}`}
          style={{ padding: '8px 16px' }}
        >
          {isDrawingPath ? 'Stop Drawing Path' : 'Draw Path'}
        </button>
        
        {!selectedObstacle && !isPlacingStart && !isPlacingFinish && (
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <label>Preview Angle:</label>
            <input
              type="range"
              min="-180"
              max="180"
              value={previewAngle}
              onChange={(e) => setPreviewAngle(parseFloat(e.target.value))}
              style={{ width: '150px' }}
            />
            <span>{previewAngle}°</span>
          </div>
        )}
      </div>

      {isDrawingPath && (
        <div style={{
          marginBottom: '15px',
          padding: '10px',
          background: '#E8F5E9',
          borderRadius: '5px',
          textAlign: 'center',
          border: '2px solid #4CAF50'
        }}>
          <strong>Path Drawing Mode Active</strong>
          <p style={{ margin: '5px 0 0 0', fontSize: '14px' }}>
            Move your mouse over the <strong>green START line</strong> to begin drawing, then follow the course and cross the <strong>red FINISH line</strong> to complete the path.
          </p>
        </div>
      )}

      {isCombinationMode && (
        <div style={{
          marginBottom: '15px',
          padding: '10px',
          background: '#FFF3E0',
          borderRadius: '5px',
          textAlign: 'center',
          border: '2px solid #FF6B35'
        }}>
          <strong>Combination Mode Active</strong>
          {currentCombinationNumber ? (
            <p style={{ margin: '5px 0 0 0', fontSize: '14px' }}>
              Placing combination {currentCombinationNumber}
              <br />
              <small>Place obstacles close together (within ~50-100 pixels). Click "Finish Combination" when done.</small>
            </p>
          ) : (
            <p style={{ margin: '5px 0 0 0', fontSize: '14px' }}>
              Click on the arena to place the first obstacle of the combination
            </p>
          )}
        </div>
      )}

      {selectedObstacle && (
        <div style={{
          marginBottom: '20px',
          padding: '15px',
          background: '#f0f0f0',
          borderRadius: '5px',
          display: 'inline-block'
        }}>
          <div style={{ marginBottom: '10px' }}>
            <label style={{ marginRight: '10px' }}>Obstacle {selectedObstacle.id} Angle:</label>
            <input
              type="range"
              min="-180"
              max="180"
              value={selectedObstacle.angle}
              onChange={handleAngleChange}
              style={{ width: '200px' }}
            />
            <span style={{ marginLeft: '10px' }}>{selectedObstacle.angle}°</span>
          </div>
          <div style={{ marginBottom: '10px' }}>
            <label style={{ marginRight: '10px' }}>Jump Direction:</label>
            <select
              value={selectedObstacle.jumpDirection || 'E'}
              onChange={handleJumpDirectionChange}
              className="select-field"
              style={{ width: 'auto', padding: '6px 12px', fontSize: '14px' }}
            >
              <option value="N">North (N)</option>
              <option value="NNE">North-Northeast (NNE)</option>
              <option value="NE">Northeast (NE)</option>
              <option value="ENE">East-Northeast (ENE)</option>
              <option value="E">East (E)</option>
              <option value="ESE">East-Southeast (ESE)</option>
              <option value="SE">Southeast (SE)</option>
              <option value="SSE">South-Southeast (SSE)</option>
              <option value="S">South (S)</option>
              <option value="SSW">South-Southwest (SSW)</option>
              <option value="SW">Southwest (SW)</option>
              <option value="WSW">West-Southwest (WSW)</option>
              <option value="W">West (W)</option>
              <option value="WNW">West-Northwest (WNW)</option>
              <option value="NW">Northwest (NW)</option>
              <option value="NNW">North-Northwest (NNW)</option>
            </select>
            <span style={{ marginLeft: '10px', fontSize: '12px', color: '#666' }}>
              Direction rider should approach from
            </span>
          </div>
          <button
            onClick={() => deleteObstacle(selectedObstacle.id)}
            className="btn-secondary"
            style={{ padding: '6px 12px', fontSize: '14px' }}
          >
            Delete Obstacle
          </button>
        </div>
      )}

      <div style={{ marginBottom: '20px' }}>
        <input
          type="text"
          placeholder="Enter course name"
          value={courseName}
          onChange={(e) => setCourseName(e.target.value)}
          className="input-field"
          style={{ maxWidth: '400px', margin: '0 auto', display: 'block' }}
        />
      </div>

      <svg
        ref={svgRef}
        width={ARENA_WIDTH}
        height={ARENA_HEIGHT}
        viewBox={`0 0 ${ARENA_WIDTH} ${ARENA_HEIGHT}`}
        className="arena"
        onClick={handleArenaClick}
        onMouseMove={handleMouseMove}
        onPointerMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onPointerUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onPointerLeave={handleMouseUp}
        style={{
          border: '2px solid #333',
          background: '#fdfdfd',
          cursor: isPlacingStart || isPlacingFinish ? 'crosshair' : isRotating ? 'grabbing' : isDragging ? 'grabbing' : 'pointer',
          display: 'block',
          margin: '20px auto',
          maxWidth: '100%',
          height: 'auto',
        }}
      >
        {/* Arena background */}
        <rect
          x="0"
          y="0"
          width={ARENA_WIDTH}
          height={ARENA_HEIGHT}
          fill="#E8F5E9"
          opacity="0.3"
        />

        {/* Grid lines */}
        {Array.from({ length: 14 }).map((_, i) => (
          <g key={`grid-${i}`} opacity="0.1">
            <line
              x1={i * (ARENA_WIDTH / 13)}
              y1={0}
              x2={i * (ARENA_WIDTH / 13)}
              y2={ARENA_HEIGHT}
              stroke="#666"
              strokeWidth="1"
            />
          </g>
        ))}
        {Array.from({ length: 10 }).map((_, i) => (
          <g key={`grid-y-${i}`} opacity="0.1">
            <line
              x1={0}
              y1={i * (ARENA_HEIGHT / 9)}
              x2={ARENA_WIDTH}
              y2={i * (ARENA_HEIGHT / 9)}
              stroke="#666"
              strokeWidth="1"
            />
          </g>
        ))}

        {/* Start line */}
        {startLine && (
          <g>
            <line
              x1={startLine.x1}
              y1={startLine.y1}
              x2={startLine.x2}
              y2={startLine.y2}
              stroke="#4CAF50"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <circle cx={startLine.x1} cy={startLine.y1} r="8" fill="#4CAF50" />
            <text
              x={startLine.x1}
              y={(startLine.y1 + startLine.y2) / 2 - 20}
              textAnchor="middle"
              fontSize="14"
              fontWeight="bold"
              fill="#4CAF50"
            >
              START
            </text>
          </g>
        )}

        {/* Finish line */}
        {finishLine && (
          <g>
            <line
              x1={finishLine.x1}
              y1={finishLine.y1}
              x2={finishLine.x2}
              y2={finishLine.y2}
              stroke="#F44336"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <circle cx={finishLine.x2} cy={finishLine.y2} r="8" fill="#F44336" />
            <text
              x={finishLine.x2 + 12}
              y={finishLine.y2 + 5}
              textAnchor="start"
              fontSize="14"
              fontWeight="bold"
              fill="#F44336"
            >
              FINISH
            </text>
          </g>
        )}

        {/* Preview obstacle */}
        {renderPreviewObstacle()}

        {/* Obstacles */}
        {obstacles.map(obs => renderObstacle(obs, false))}

        {/* Drawn path */}
        {path.length > 1 && (
          <path
            d={convertPathToSVG()}
            fill="none"
            stroke="#FF6B35"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.8"
          />
        )}

        {/* Route preview (auto-generated) */}
        {obstacles.length > 0 && startLine && finishLine && path.length === 0 && (
          <path
            d={generateRoutePath()}
            fill="none"
            stroke="#7E57C2"
            strokeWidth="3"
            strokeDasharray="8,6"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.75"
          />
        )}
      </svg>

      <div className="button-group">
        <button onClick={saveCourse} className="btn-primary">
          Save Course
        </button>
        <button onClick={() => {
          if (onCancel) {
            onCancel();
          } else {
            router.push('/game');
          }
        }} className="btn-secondary">
          Cancel
        </button>
      </div>

      <div style={{ marginTop: '20px', color: '#666' }}>
        <p><strong>Instructions:</strong></p>
        <ul style={{ textAlign: 'left', maxWidth: '600px', margin: '0 auto' }}>
          <li>Select obstacle type (Vertical, Oxer, Liverpool, Triple Bar, or Wall)</li>
          <li>Click on the arena to place obstacles</li>
          <li><strong>Combination obstacles:</strong> Click "Start Combination", then place obstacles close together (within ~50-100 pixels). They'll be numbered with letters (4a, 4b, etc.)</li>
          <li>Click on an obstacle to select it and adjust its angle</li>
          <li>Place Start and Finish lines</li>
          <li><strong>Draw Path (Optional):</strong> Click "Draw Path", then move your mouse over the start line to begin drawing. Follow the course path and cross the finish line to complete. The drawn path will be saved with the course.</li>
          <li>Enter a course name and save</li>
        </ul>
      </div>
    </div>
  );
}

