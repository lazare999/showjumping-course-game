'use client';

import { useState, useEffect, useRef } from 'react';
import { useGame } from '../context/GameContext';
import { getAllCourses, getCourseById } from '../utils/courseLoader';
import '../styles/game.css';

export default function GameArena() {
  const { playerName, selectedCourse } = useGame();
  const [course, setCourse] = useState(null);
  const svgRef = useRef(null);
  const [gameStarted, setGameStarted] = useState(false);
  const [path, setPath] = useState([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [crossedStart, setCrossedStart] = useState(false);
  const [crossedFinish, setCrossedFinish] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [message, setMessage] = useState('Press START to begin');
  const [isLandscape, setIsLandscape] = useState(false);
  const [isMobile, setIsMobile] = useState(() => {
    // Initialize mobile detection immediately
    // Check for touch device and mobile user agent, not just width
    if (typeof window !== 'undefined') {
      const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      const isMobileUserAgent = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      // Also check if height is reasonable for mobile (landscape mode)
      const isMobileSize = window.innerHeight <= 1024 && (window.innerWidth <= 1024 || (hasTouch && isMobileUserAgent));
      return hasTouch && (isMobileUserAgent || isMobileSize);
    }
    return false;
  });
  const [timerStart, setTimerStart] = useState(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerHeight;
    }
    return 0;
  });

  // Load course
  useEffect(() => {
    const loadCourse = async () => {
      const loadedCourse = await getCourseById(selectedCourse);
      setCourse(loadedCourse);
    };
    if (selectedCourse) {
      loadCourse();
    }
  }, [selectedCourse]);

  // Force SVG to recalculate size on mobile - this fixes the initial scaling issue
  useEffect(() => {
    if (isMobile && svgRef.current && course) {
      const forceResize = () => {
        if (svgRef.current && course) {
          const svg = svgRef.current;
          const container = svg.parentElement; // arena-container
          const arenaSection = container?.parentElement; // arena-section
          
          if (container && arenaSection) {
            // Get actual available dimensions
            const arenaSectionRect = arenaSection.getBoundingClientRect();
            const containerRect = container.getBoundingClientRect();
            
            // Calculate available space (accounting for any padding)
            // For Chrome on iPhone 17, we need even more conservative sizing
            // Detect if it's Chrome browser
            const isChrome = /Chrome/.test(navigator.userAgent) && /Google Inc/.test(navigator.vendor);
            const isIPhone = /iPhone/.test(navigator.userAgent);
            const isChromeOnIPhone = isChrome && isIPhone;
            
            // Use much larger safety margin for Chrome on iPhone
            const SAFETY_MARGIN = isChromeOnIPhone ? 50 : 30; // Extra margin for Chrome on iPhone
            const availableWidth = Math.max(0, arenaSectionRect.width - SAFETY_MARGIN);
            const availableHeight = Math.max(0, arenaSectionRect.height - SAFETY_MARGIN);
            
            // Get course aspect ratio
            const courseAspectRatio = course.arena.width / course.arena.height;
            const availableAspectRatio = availableWidth / availableHeight;
            
            // Use a much more conservative percentage-based approach for Chrome on iPhone
            // Calculate at 70% of available space for Chrome on iPhone to guarantee it fits
            const PERCENTAGE_SCALE = isChromeOnIPhone ? 0.70 : 0.75; // Even more conservative for Chrome
            const scaledAvailableWidth = availableWidth * PERCENTAGE_SCALE;
            const scaledAvailableHeight = availableHeight * PERCENTAGE_SCALE;
            
            // Calculate the size that fits within scaled available space while maintaining aspect ratio
            let finalWidth, finalHeight;
            
            const scaledAspectRatio = scaledAvailableWidth / scaledAvailableHeight;
            
            if (scaledAspectRatio > courseAspectRatio) {
              // Available space is wider - fit by height
              finalHeight = scaledAvailableHeight;
              finalWidth = finalHeight * courseAspectRatio;
            } else {
              // Available space is taller - fit by width
              finalWidth = scaledAvailableWidth;
              finalHeight = finalWidth / courseAspectRatio;
            }
            
            // Ensure we don't exceed scaled available space
            finalWidth = Math.min(finalWidth, scaledAvailableWidth);
            finalHeight = Math.min(finalHeight, scaledAvailableHeight);
            
            // Apply additional safety margin to final dimensions to prevent any overflow
            // Significantly increased margin for Chrome on iPhone 17
            const FINAL_MARGIN = isChromeOnIPhone ? 35 : 25; // Extra margin for Chrome
            finalWidth = Math.floor(finalWidth - FINAL_MARGIN); // Floor and subtract for safety
            finalHeight = Math.floor(finalHeight - FINAL_MARGIN);
            
            // Ensure minimum size
            finalWidth = Math.max(100, finalWidth);
            finalHeight = Math.max(100, finalHeight);
            
            // Apply calculated dimensions with strict constraints
            // Use percentage-based sizing with viewBox for better scaling
            svg.style.width = `${finalWidth}px`;
            svg.style.height = `${finalHeight}px`;
            svg.style.maxWidth = `${finalWidth}px`;
            svg.style.maxHeight = `${finalHeight}px`;
            svg.style.display = 'block';
            svg.style.margin = '0 auto';
            svg.style.overflow = 'hidden';
            svg.style.boxSizing = 'border-box';
            svg.style.touchAction = 'none'; // Prevent zoom gestures
            
            // Ensure container also has overflow hidden and prevents zoom
            container.style.overflow = 'hidden';
            container.style.maxWidth = `${availableWidth + SAFETY_MARGIN}px`;
            container.style.maxHeight = `${availableHeight + SAFETY_MARGIN}px`;
            container.style.touchAction = 'none';
            
            // Set attributes - use viewBox for proper scaling
            svg.setAttribute('width', finalWidth.toString());
            svg.setAttribute('height', finalHeight.toString());
            // Ensure viewBox is set correctly
            if (!svg.getAttribute('viewBox')) {
              svg.setAttribute('viewBox', `0 0 ${course.arena.width} ${course.arena.height}`);
            }
            
            // Force reflow to apply changes
            void svg.offsetWidth;
            void svg.offsetHeight;
            void container.offsetWidth;
            void container.offsetHeight;
            void arenaSection.offsetWidth;
            void arenaSection.offsetHeight;
            
            // Double-check after reflow that dimensions are correct
            // Wait a moment for layout to settle, then verify
            setTimeout(() => {
              const svgRect = svg.getBoundingClientRect();
              const containerCheckRect = container.getBoundingClientRect();
              const arenaCheckRect = arenaSection.getBoundingClientRect();
              
              // Use the smaller of container or arena section, with large safety margin
              // Extra margin for Chrome on iPhone
              const isChrome = /Chrome/.test(navigator.userAgent) && /Google Inc/.test(navigator.vendor);
              const isIPhone = /iPhone/.test(navigator.userAgent);
              const isChromeOnIPhone = isChrome && isIPhone;
              const checkMargin = isChromeOnIPhone ? 35 : 20;
              
              const actualAvailableWidth = Math.min(containerCheckRect.width, arenaCheckRect.width) - checkMargin;
              const actualAvailableHeight = Math.min(containerCheckRect.height, arenaCheckRect.height) - checkMargin;
              
              if (svgRect.width > actualAvailableWidth || svgRect.height > actualAvailableHeight) {
                // If still too large, recalculate much more conservatively
                const scaleX = actualAvailableWidth / svgRect.width;
                const scaleY = actualAvailableHeight / svgRect.height;
                const scale = Math.min(scaleX, scaleY) * (isChromeOnIPhone ? 0.80 : 0.85); // 80% for Chrome on iPhone
                
                const adjustedWidth = Math.floor(svgRect.width * scale);
                const adjustedHeight = Math.floor(svgRect.height * scale);
                
                svg.style.width = `${adjustedWidth}px`;
                svg.style.height = `${adjustedHeight}px`;
                svg.style.maxWidth = `${adjustedWidth}px`;
                svg.style.maxHeight = `${adjustedHeight}px`;
                svg.setAttribute('width', adjustedWidth.toString());
                svg.setAttribute('height', adjustedHeight.toString());
              }
            }, 50);
          }
        }
      };
      
      // Use ResizeObserver for more reliable sizing - watch both container and arena section
      let resizeObserver = null;
      if (svgRef.current) {
        const container = svgRef.current.parentElement;
        const arenaSection = container?.parentElement;
        
        resizeObserver = new ResizeObserver((entries) => {
          for (const entry of entries) {
            // Immediately recalculate when size changes
            forceResize();
            // Also do it after a small delay to catch any layout shifts
            setTimeout(forceResize, 50);
          }
        });
        
        if (container) {
          resizeObserver.observe(container);
        }
        if (arenaSection) {
          resizeObserver.observe(arenaSection);
        }
      }
      
      // Call multiple times to ensure it works on initial load
      // The delays help catch different stages of layout calculation
      // For iPhone 17 and similar devices, we need more immediate calls
      // Start with a more conservative calculation
      const initialResize = () => {
        if (svgRef.current && course) {
          const svg = svgRef.current;
          const container = svg.parentElement;
          const arenaSection = container?.parentElement;
          
          if (container && arenaSection) {
            // Get dimensions and apply very conservative sizing
            // Use much larger margins to ensure no scrolling/zooming needed
            const isChrome = /Chrome/.test(navigator.userAgent) && /Google Inc/.test(navigator.vendor);
            const isIPhone = /iPhone/.test(navigator.userAgent);
            const isChromeOnIPhone = isChrome && isIPhone;
            
            const arenaSectionRect = arenaSection.getBoundingClientRect();
            // Use even smaller percentage for Chrome on iPhone
            const initialMargin = isChromeOnIPhone ? 60 : 40;
            const initialScale = isChromeOnIPhone ? 0.65 : 0.70; // 65% for Chrome on iPhone
            const availableWidth = Math.max(0, (arenaSectionRect.width - initialMargin) * initialScale);
            const availableHeight = Math.max(0, (arenaSectionRect.height - initialMargin) * initialScale);
            const courseAspectRatio = course.arena.width / course.arena.height;
            
            let w, h;
            if ((availableWidth / availableHeight) > courseAspectRatio) {
              h = availableHeight;
              w = h * courseAspectRatio;
            } else {
              w = availableWidth;
              h = w / courseAspectRatio;
            }
            
            // Very conservative - subtract more for Chrome on iPhone
            const subtractMargin = isChromeOnIPhone ? 40 : 30;
            w = Math.floor(w - subtractMargin);
            h = Math.floor(h - subtractMargin);
            
            svg.style.width = `${w}px`;
            svg.style.height = `${h}px`;
            svg.style.maxWidth = `${w}px`;
            svg.style.maxHeight = `${h}px`;
          }
        }
      };
      
      // Run initial conservative resize immediately
      initialResize();
      
      // Then run the full resize function multiple times
      forceResize();
      // Use requestAnimationFrame for immediate next frame
      requestAnimationFrame(() => {
        forceResize();
        requestAnimationFrame(() => {
          forceResize();
          // Verify after a moment
          setTimeout(() => {
            const svg = svgRef.current;
            if (svg) {
              const rect = svg.getBoundingClientRect();
              const container = svg.parentElement?.parentElement;
              if (container) {
                const containerRect = container.getBoundingClientRect();
                if (rect.width > containerRect.width || rect.height > containerRect.height) {
                  forceResize(); // Recalculate if still too large
                }
              }
            }
          }, 100);
        });
      });
      const timeout1 = setTimeout(forceResize, 10);
      const timeout2 = setTimeout(forceResize, 50);
      const timeout3 = setTimeout(forceResize, 100);
      const timeout4 = setTimeout(forceResize, 200);
      const timeout5 = setTimeout(forceResize, 400);
      const timeout6 = setTimeout(forceResize, 600);
      const timeout7 = setTimeout(forceResize, 800);
      
      // Also trigger on orientation change and resize
      const handleResize = () => {
        setTimeout(forceResize, 50);
        setTimeout(forceResize, 200);
        setTimeout(forceResize, 400);
      };
      
      window.addEventListener('resize', handleResize);
      window.addEventListener('orientationchange', () => {
        setTimeout(forceResize, 100);
        setTimeout(forceResize, 300);
        setTimeout(forceResize, 600);
      });
      
      return () => {
        clearTimeout(timeout1);
        clearTimeout(timeout2);
        clearTimeout(timeout3);
        clearTimeout(timeout4);
        clearTimeout(timeout5);
        clearTimeout(timeout6);
        clearTimeout(timeout7);
        window.removeEventListener('resize', handleResize);
        if (resizeObserver) {
          resizeObserver.disconnect();
        }
      };
    }
  }, [isMobile, course, isLandscape]);

  // Check orientation and mobile device continuously, and update viewport height
  useEffect(() => {
    // Detect and reset zoom if it occurs
    const checkAndResetZoom = () => {
      if (isMobile && typeof window !== 'undefined') {
        const currentZoom = window.visualViewport 
          ? window.visualViewport.scale 
          : window.devicePixelRatio;
        
        // If zoom is detected (greater than 1.0), reset it
        if (currentZoom > 1.01) {
          // Reset zoom by reloading viewport
          document.body.style.zoom = '1';
          if (window.visualViewport) {
            // Force viewport reset
            const viewport = document.querySelector('meta[name="viewport"]');
            if (viewport) {
              viewport.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no, viewport-fit=cover');
            }
          }
        }
      }
    };
    
    const checkOrientation = () => {
      const isLandscapeMode = window.innerWidth > window.innerHeight;
      // Better mobile detection - check for touch and user agent, not just width
      const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      const isMobileUserAgent = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      // For landscape mode, check if height is reasonable for mobile
      const isMobileSize = window.innerHeight <= 1024 && (window.innerWidth <= 1024 || (hasTouch && isMobileUserAgent));
      const isMobileDevice = hasTouch && (isMobileUserAgent || isMobileSize);
      setIsLandscape(isLandscapeMode);
      setIsMobile(isMobileDevice);
      
      // Check and reset zoom
      checkAndResetZoom();
      
      // Update viewport height - use innerHeight for Chrome compatibility
      if (isMobileDevice) {
        // Use visualViewport if available (Chrome), otherwise use innerHeight
        const actualHeight = window.visualViewport ? window.visualViewport.height : window.innerHeight;
        setViewportHeight(actualHeight);
        
        // Also set it directly on the container and root elements for immediate effect
        const gameContainer = document.querySelector('.game-container.game-landscape-mode');
        if (gameContainer) {
          gameContainer.style.height = `${actualHeight}px`;
          gameContainer.style.maxHeight = `${actualHeight}px`;
        }
        
        // Set CSS variable for Chrome compatibility
        document.documentElement.style.setProperty('--js-viewport-height', `${actualHeight}px`);
        
        // Also update body/html if they have the landscape class
        if (document.body.classList.contains('game-landscape-active')) {
          document.body.style.height = `${actualHeight}px`;
          document.documentElement.style.height = `${actualHeight}px`;
        }
      }
    };

    checkOrientation();
    
    // Check more frequently during game
    const interval = setInterval(checkOrientation, 500);
    
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', () => {
      // Delay check to allow orientation to settle
      setTimeout(checkOrientation, 100);
      setTimeout(checkOrientation, 300);
    });
    
    // Also listen for visual viewport changes (Chrome specific)
    if (window.visualViewport) {
      const handleViewportChange = () => {
        if (isMobile) {
          const actualHeight = window.visualViewport.height;
          setViewportHeight(actualHeight);
          const gameContainer = document.querySelector('.game-container.game-landscape-mode');
          if (gameContainer) {
            gameContainer.style.height = `${actualHeight}px`;
            gameContainer.style.maxHeight = `${actualHeight}px`;
          }
          document.documentElement.style.setProperty('--js-viewport-height', `${actualHeight}px`);
          if (document.body.classList.contains('game-landscape-active')) {
            document.body.style.height = `${actualHeight}px`;
            document.documentElement.style.height = `${actualHeight}px`;
          }
        }
      };
      window.visualViewport.addEventListener('resize', handleViewportChange);
      window.visualViewport.addEventListener('scroll', handleViewportChange);
      
      return () => {
        clearInterval(interval);
        window.removeEventListener('resize', checkOrientation);
        window.removeEventListener('orientationchange', checkOrientation);
        if (window.visualViewport) {
          window.visualViewport.removeEventListener('resize', handleViewportChange);
          window.visualViewport.removeEventListener('scroll', handleViewportChange);
        }
      };
    }

    return () => {
      clearInterval(interval);
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, [isMobile]);

  // Prevent body scrolling and zooming when landscape layout is active on mobile
  useEffect(() => {
    if (isMobile) {
      // Prevent zoom gestures
      const preventZoom = (e) => {
        if (e.touches.length > 1) {
          e.preventDefault();
        }
      };
      
      // Prevent double-tap zoom
      let lastTouchEnd = 0;
      const preventDoubleTapZoom = (e) => {
        const now = Date.now();
        if (now - lastTouchEnd <= 300) {
          e.preventDefault();
        }
        lastTouchEnd = now;
      };
      
      // Calculate and set viewport height immediately for Chrome compatibility
      const calculateViewportHeight = () => {
        const actualHeight = window.visualViewport ? window.visualViewport.height : window.innerHeight;
        setViewportHeight(actualHeight);
        document.documentElement.style.setProperty('--js-viewport-height', `${actualHeight}px`);
        return actualHeight;
      };
      
      const initialHeight = calculateViewportHeight();
      
      // On mobile, always lock scrolling immediately when component loads
      // This prevents any scrolling and ensures course fits on screen
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
      document.body.style.position = 'fixed';
      document.body.style.top = '0';
      document.body.style.left = '0';
      document.body.style.width = '100%';
      document.body.style.height = `${initialHeight}px`;
      document.documentElement.style.height = `${initialHeight}px`;
      // Prevent zoom via meta tag and CSS
      document.body.style.touchAction = 'none';
      // Also add class to html/body for CSS targeting
      document.documentElement.classList.add('game-landscape-active');
      document.body.classList.add('game-landscape-active');
      
      // Add event listeners to prevent zoom
      document.addEventListener('touchstart', preventZoom, { passive: false });
      document.addEventListener('touchend', preventDoubleTapZoom, { passive: false });
      document.addEventListener('touchmove', preventZoom, { passive: false });
      document.addEventListener('gesturestart', (e) => e.preventDefault());
      document.addEventListener('gesturechange', (e) => e.preventDefault());
      document.addEventListener('gestureend', (e) => e.preventDefault());
      
      // Listen for visual viewport changes (Chrome)
      if (window.visualViewport) {
        const handleViewportResize = () => {
          const newHeight = window.visualViewport.height;
          setViewportHeight(newHeight);
          document.documentElement.style.setProperty('--js-viewport-height', `${newHeight}px`);
          document.body.style.height = `${newHeight}px`;
          document.documentElement.style.height = `${newHeight}px`;
        };
        window.visualViewport.addEventListener('resize', handleViewportResize);
        
        return () => {
          window.visualViewport?.removeEventListener('resize', handleViewportResize);
          document.removeEventListener('touchstart', preventZoom);
          document.removeEventListener('touchend', preventDoubleTapZoom);
          document.removeEventListener('touchmove', preventZoom);
          document.removeEventListener('gesturestart', (e) => e.preventDefault());
          document.removeEventListener('gesturechange', (e) => e.preventDefault());
          document.removeEventListener('gestureend', (e) => e.preventDefault());
        };
      }
      
      return () => {
        document.removeEventListener('touchstart', preventZoom);
        document.removeEventListener('touchend', preventDoubleTapZoom);
        document.removeEventListener('touchmove', preventZoom);
      };
    } else {
      // On desktop, only lock when game is started and in landscape
      if (gameStarted && isLandscape) {
        document.body.style.overflow = 'hidden';
        document.documentElement.style.overflow = 'hidden';
      } else {
        document.body.style.overflow = '';
        document.documentElement.style.overflow = '';
      }
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.left = '';
      document.body.style.width = '';
      document.body.style.height = '';
      document.documentElement.classList.remove('game-landscape-active');
      document.body.classList.remove('game-landscape-active');
    }
    
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.left = '';
      document.body.style.width = '';
      document.body.style.height = '';
      document.documentElement.classList.remove('game-landscape-active');
      document.body.classList.remove('game-landscape-active');
    };
  }, [gameStarted, isLandscape, isMobile]);

  // Timer effect - update elapsed time every 100ms
  useEffect(() => {
    if (timerStart && !crossedFinish) {
      const interval = setInterval(() => {
        setElapsedTime(Date.now() - timerStart);
      }, 100);
      return () => clearInterval(interval);
    }
  }, [timerStart, crossedFinish]);

  if (!course) {
    return <div>Loading course...</div>;
  }

  const HIT_RADIUS = 18;
  const APPROACH_CHECK_POINTS = 10; // Number of points to check for approach direction
  const APPROACH_ANGLE_TOLERANCE = Math.PI / 2; // 90 degrees tolerance - more lenient for mouse/touch input

  const distance = (x1, y1, x2, y2) =>
    Math.sqrt((x1 - x2) ** 2 + (y1 - y2) ** 2);

  // Calculate angle between two vectors
  const angleBetween = (v1x, v1y, v2x, v2y) => {
    const dot = v1x * v2x + v1y * v2y;
    const mag1 = Math.sqrt(v1x * v1x + v1y * v1y);
    const mag2 = Math.sqrt(v2x * v2x + v2y * v2y);
    if (mag1 === 0 || mag2 === 0) return Math.PI;
    return Math.acos(Math.max(-1, Math.min(1, dot / (mag1 * mag2))));
  };

 // Check if obstacle is approached from correct direction
 // Original working logic - compares actual movement direction with expected approach direction
const checkApproachDirection = (currentX, currentY, obstacle, previousObstacle) => {
  if (path.length < APPROACH_CHECK_POINTS) return true; // Not enough path data yet
  
  // Get recent path points to determine movement direction
  const recentPoints = path.slice(-APPROACH_CHECK_POINTS);
  const approachStart = recentPoints[0];
  
  // Calculate actual movement vector (direction player is moving)
  const actualDx = currentX - approachStart.x;
  const actualDy = currentY - approachStart.y;
  
  // Calculate expected approach vector (from previous obstacle to current)
  let expectedDx, expectedDy;
  if (previousObstacle) {
    expectedDx = obstacle.x - previousObstacle.x;
    expectedDy = obstacle.y - previousObstacle.y;
  } else {
    // First obstacle - approach from start line
    const startMidX = (course.startLine.x1 + course.startLine.x2) / 2;
    const startMidY = (course.startLine.y1 + course.startLine.y2) / 2;
    expectedDx = obstacle.x - startMidX;
    expectedDy = obstacle.y - startMidY;
  }
  
  // Normalize vectors
  const actualMag = Math.sqrt(actualDx * actualDx + actualDy * actualDy);
  const expectedMag = Math.sqrt(expectedDx * expectedDx + expectedDy * expectedDy);
  if (actualMag === 0 || expectedMag === 0) return true;
  
  const actualNormX = actualDx / actualMag;
  const actualNormY = actualDy / actualMag;
  const expectedNormX = expectedDx / expectedMag;
  const expectedNormY = expectedDy / expectedMag;
  
  // Calculate angle between actual movement and expected approach
  const angle = angleBetween(actualNormX, actualNormY, expectedNormX, expectedNormY);
  
  // Allow if angle is within tolerance (player is moving toward obstacle from correct direction)
  return angle <= APPROACH_ANGLE_TOLERANCE;
};

  const failGame = (msg) => {
    setCompleted(true);
    setIsDrawing(false);
    setMessage(msg);
    // Stop the timer on error
    if (timerStart) {
      const finalTime = Date.now() - timerStart;
      setElapsedTime(finalTime);
      setTimerStart(null);
    }
  };

  // Format time as MM:SS.mmm
  const formatTime = (milliseconds) => {
    const totalSeconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const ms = Math.floor((milliseconds % 1000) / 100);
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${ms}`;
  };

  // Reset game to initial state
  const resetGame = () => {
    setGameStarted(false);
    setPath([]);
    setIsDrawing(false);
    setCrossedStart(false);
    setCrossedFinish(false);
    setCurrentIndex(0);
    setCompleted(false);
    setMessage('Press START to begin');
    setIsLandscape(window.innerWidth > window.innerHeight);
    setTimerStart(null);
    setElapsedTime(0);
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

  // Export path to clipboard
  const exportPath = () => {
    const svgPath = convertPathToSVG();
    if (svgPath) {
      navigator.clipboard.writeText(svgPath).then(() => {
        alert('Path copied to clipboard! Paste it into your routePath property.');
        console.log('SVG Path:\n', svgPath);
      }).catch(() => {
        // Fallback: log to console
        console.log('SVG Path (copy manually):\n', svgPath);
        alert('Path logged to console. Check browser console (F12)');
      });
    } else {
      alert('No path to export. Draw a path first!');
    }
  };

  // START button clicked
  const handleStartButton = () => {
    // Check if device is in landscape mode
    const isLandscapeMode = window.innerWidth > window.innerHeight;
    
    // Start the game even if not in landscape - the overlay will show
    setGameStarted(true);
    setIsLandscape(isLandscapeMode);
    setIsDrawing(false); // Don't start drawing until start line is crossed
    
    if (isLandscapeMode) {
      setMessage('Cross the green START line to begin drawing');
    } else {
      setMessage('Please rotate your device to landscape mode to play');
    }
    
    setPath([]);
    setCurrentIndex(0);
    setCrossedStart(false);
    setCrossedFinish(false);
    setCompleted(false);
  };

  // Helper function to get coordinates from event (works for both mouse and touch)
  const getEventCoordinates = (e) => {
    const svg = svgRef.current;
    if (!svg || !course) return { x: 0, y: 0 };

    const rect = svg.getBoundingClientRect();
    
    // Handle touch events - check multiple possible sources
    let clientX = 0, clientY = 0;
    if (e.touches && e.touches.length > 0) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else if (e.changedTouches && e.changedTouches.length > 0) {
      clientX = e.changedTouches[0].clientX;
      clientY = e.changedTouches[0].clientY;
    } else if (e.nativeEvent) {
      // Fallback to nativeEvent for pointer events
      if (e.nativeEvent.touches && e.nativeEvent.touches.length > 0) {
        clientX = e.nativeEvent.touches[0].clientX;
        clientY = e.nativeEvent.touches[0].clientY;
      } else {
        clientX = e.nativeEvent.clientX || e.clientX || 0;
        clientY = e.nativeEvent.clientY || e.clientY || 0;
      }
    } else {
      clientX = e.clientX || 0;
      clientY = e.clientY || 0;
    }
    
    // Get relative position within the SVG element
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    
    // Use SVG's createSVGPoint for accurate coordinate conversion
    // This properly handles viewBox scaling and any CSS transforms
    try {
      const point = svg.createSVGPoint();
      point.x = x;
      point.y = y;
      
      // Get the transformation matrix from screen to SVG coordinates
      const ctm = svg.getScreenCTM();
      if (ctm) {
        const inverseCTM = ctm.inverse();
        const svgPoint = point.matrixTransform(inverseCTM);
        return { x: svgPoint.x, y: svgPoint.y };
      } else {
        // Fallback if CTM is not available
        throw new Error('CTM not available');
      }
    } catch (err) {
      // Fallback: manual calculation accounting for viewBox and preserveAspectRatio
      // Get the actual viewBox dimensions
      const viewBox = svg.viewBox.baseVal;
      const viewBoxWidth = viewBox.width || course.arena.width;
      const viewBoxHeight = viewBox.height || course.arena.height;
      
      // Calculate the scale factor accounting for preserveAspectRatio="xMidYMid meet"
      const scaleX = rect.width / viewBoxWidth;
      const scaleY = rect.height / viewBoxHeight;
      const scale = Math.min(scaleX, scaleY); // "meet" uses the smaller scale
      
      // Calculate the offset (centering)
      const scaledWidth = viewBoxWidth * scale;
      const scaledHeight = viewBoxHeight * scale;
      const offsetX = (rect.width - scaledWidth) / 2;
      const offsetY = (rect.height - scaledHeight) / 2;
      
      // Convert screen coordinates to SVG coordinates
      const svgX = (x - offsetX) / scale;
      const svgY = (y - offsetY) / scale;
      
      return { x: svgX, y: svgY };
    }
  };

  // Mouse/Touch move (draw path)
  const handleMove = (e) => {
    if (!gameStarted || completed || crossedFinish) return;

    const { x: offsetX, y: offsetY } = getEventCoordinates(e);

    // Check START line (works for both horizontal and vertical lines)
    if (!crossedStart) {
      const startMidX = (course.startLine.x1 + course.startLine.x2) / 2;
      const startMidY = (course.startLine.y1 + course.startLine.y2) / 2;
      // Check if point is near the start line (within HIT_RADIUS)
      const distToStart = distance(offsetX, offsetY, startMidX, startMidY);
      // Also check distance to line segment
      const lineLength = Math.sqrt(
        (course.startLine.x2 - course.startLine.x1) ** 2 +
        (course.startLine.y2 - course.startLine.y1) ** 2
      );
      const lineDx = course.startLine.x2 - course.startLine.x1;
      const lineDy = course.startLine.y2 - course.startLine.y1;
      const t = Math.max(0, Math.min(1, 
        ((offsetX - course.startLine.x1) * lineDx + (offsetY - course.startLine.y1) * lineDy) / (lineLength * lineLength)
      ));
      const projX = course.startLine.x1 + t * lineDx;
      const projY = course.startLine.y1 + t * lineDy;
      const distToLine = distance(offsetX, offsetY, projX, projY);
      
      if (distToLine < HIT_RADIUS || distToStart < HIT_RADIUS) {
        setCrossedStart(true);
        setIsDrawing(true); // Start drawing after crossing start line
        setPath([{ x: offsetX, y: offsetY }]); // Start path at crossing point
        setTimerStart(Date.now()); // Start the timer
        setElapsedTime(0);
        setMessage('Game started! Remember the course - no numbers will be shown. Follow the correct order and approach from the right direction!');
      }
      return; // don't check obstacles or draw path before crossing start
    }

    // Only add points to path if we've crossed start and haven't crossed finish
    if (isDrawing && !crossedFinish) {
      setPath((prev) => [...prev, { x: offsetX, y: offsetY }]);
    }

    // Check current obstacle
    const expectedId = course.correctOrder[currentIndex];
    const expectedObs = course.obstacles.find((o) => o.id === expectedId);

    if (expectedObs && distance(offsetX, offsetY, expectedObs.x, expectedObs.y) < HIT_RADIUS) {
      // Get previous obstacle for direction checking
      let previousObs = null;
      if (currentIndex > 0) {
        const prevId = course.correctOrder[currentIndex - 1];
        previousObs = course.obstacles.find((o) => o.id === prevId);
      }
      
      // Check if approached from correct direction
      if (!checkApproachDirection(offsetX, offsetY, expectedObs, previousObs)) {
        failGame('Wrong approach direction ❌ - Jump from the correct side!');
        return;
      }
      
      // Calculate new index after hitting this obstacle
      const newIndex = currentIndex + 1;
      setCurrentIndex(newIndex);
      
      if (newIndex < course.correctOrder.length) {
        setMessage(`Good! Next obstacle...`);
      } else {
        setMessage(`All obstacles cleared! Head to finish.`);
      }
      return;
    }

    // Check wrong obstacles
    for (let obs of course.obstacles) {
      const obsIndex = course.correctOrder.indexOf(obs.id);
      const alreadyPassed = obsIndex < currentIndex;
      if (alreadyPassed) continue;
      if (obs.id === expectedId) continue;

      if (distance(offsetX, offsetY, obs.x, obs.y) < HIT_RADIUS) {
        failGame('Wrong obstacle ❌');
        return;
      }
    }

    // FINISH line (works for both horizontal and vertical lines)
    const finishMidX = (course.finishLine.x1 + course.finishLine.x2) / 2;
    const finishMidY = (course.finishLine.y1 + course.finishLine.y2) / 2;
    const distToFinish = distance(offsetX, offsetY, finishMidX, finishMidY);
    // Also check distance to line segment
    const finishLineLength = Math.sqrt(
      (course.finishLine.x2 - course.finishLine.x1) ** 2 +
      (course.finishLine.y2 - course.finishLine.y1) ** 2
    );
    const finishLineDx = course.finishLine.x2 - course.finishLine.x1;
    const finishLineDy = course.finishLine.y2 - course.finishLine.y1;
    const finishT = Math.max(0, Math.min(1,
      ((offsetX - course.finishLine.x1) * finishLineDx + (offsetY - course.finishLine.y1) * finishLineDy) / (finishLineLength * finishLineLength)
    ));
    const finishProjX = course.finishLine.x1 + finishT * finishLineDx;
    const finishProjY = course.finishLine.y1 + finishT * finishLineDy;
    const distToFinishLine = distance(offsetX, offsetY, finishProjX, finishProjY);
    
    if (distToFinishLine < HIT_RADIUS || distToFinish < HIT_RADIUS) {
      // Only check finish if we haven't already crossed it
      if (crossedFinish) {
        return; // Already processed finish
      }
      
      // Add the finish crossing point to path before stopping
      if (isDrawing) {
        setPath((prev) => [...prev, { x: offsetX, y: offsetY }]);
      }
      
      setCrossedFinish(true);
      setIsDrawing(false); // Stop drawing after crossing finish line
      
      // Stop the timer
      if (timerStart) {
        const finalTime = Date.now() - timerStart;
        setElapsedTime(finalTime);
        setTimerStart(null);
      }
      
      // Check if all obstacles have been completed
      // currentIndex should equal course.correctOrder.length when all obstacles are done
      // (because it increments after each obstacle, so after the last one it equals length)
      if (currentIndex >= course.correctOrder.length) {
        setCompleted(true);
        setMessage('Perfect round 🎉');
      } else {
        failGame(`Finished too early ❌ - You completed ${currentIndex} of ${course.correctOrder.length} obstacles`);
      }
      return; // Stop processing after crossing finish
    }
  };

  // Apply landscape mode class on mobile devices immediately, on desktop only when game starts
  const shouldApplyLandscapeMode = isMobile || gameStarted;
  
  return (
    <div 
      className={`game-container ${shouldApplyLandscapeMode ? 'game-landscape-mode' : ''}`}
      style={isMobile ? {
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100vw',
        height: viewportHeight > 0 ? `${viewportHeight}px` : '100vh',
        maxWidth: '100vw',
        maxHeight: viewportHeight > 0 ? `${viewportHeight}px` : '100vh',
        overflow: 'hidden',
        margin: 0,
        padding: 0,
        zIndex: 1
      } : {}}
    >
      {/* Regular header - only shown when game not started and NOT on mobile */}
      {!gameStarted && !isMobile && (
        <div className="game-header">
          <h2>{course.name}</h2>
          {playerName && <p className="player-name">Rider: {playerName}</p>}
        </div>
      )}

      {/* Landscape mode warning overlay - show immediately on mobile if not in landscape */}
      {isMobile && !isLandscape && (
        <div className="rotate-phone-overlay">
          <div className="rotate-phone-content">
            <p className="rotate-phone-text">Please rotate your device to landscape mode to view the course</p>
          </div>
        </div>
      )}

      {/* Start button - only shown when game not started and NOT on mobile */}
      {!gameStarted && !isMobile && (
        <div style={{ 
          marginBottom: '10px', 
          display: 'flex', 
          gap: '10px', 
          justifyContent: 'center'
        }}>
          <button onClick={handleStartButton} className="btn-primary">
            START
          </button>
          {path.length > 0 && (
            <button onClick={exportPath} className="btn-secondary" style={{ fontSize: '14px', padding: '8px 16px' }}>
              Export Path
            </button>
          )}
        </div>
      )}

      {/* On mobile, always show landscape layout; on desktop, show when game started */}
      {(gameStarted || isMobile) ? (
        <div className="game-landscape-layout">
          {/* Arena section */}
          <div className="arena-section">
            <div
              className="arena-container"
              style={{
                touchAction: 'none',
                WebkitTouchCallout: 'none',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                overflow: 'hidden',
              }}
            >
              <svg
                ref={svgRef}
                width={isMobile ? '100%' : course.arena.width}
                height={isMobile ? '100%' : course.arena.height}
                viewBox={`0 0 ${course.arena.width} ${course.arena.height}`}
                preserveAspectRatio="xMidYMid meet"
                className="arena"
                onPointerMove={handleMove}
                onPointerDown={(e) => {
                  if (gameStarted && !completed) {
                    e.preventDefault();
                    handleMove(e);
                  }
                }}
                onTouchStart={(e) => {
                  if (gameStarted && !completed) {
                    e.preventDefault();
                    e.stopPropagation();
                    handleMove(e);
                  }
                }}
                onTouchMove={(e) => {
                  if (gameStarted && !completed) {
                    e.preventDefault();
                    e.stopPropagation();
                    handleMove(e);
                  }
                }}
                onTouchEnd={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onMouseMove={(e) => {
                  if (gameStarted && !completed) {
                    handleMove(e);
                  }
                }}
                onMouseDown={(e) => {
                  if (gameStarted && !completed) {
                    e.preventDefault();
                    handleMove(e);
                  }
                }}
                style={{
                  border: isMobile ? 'none' : '2px solid #333',
                  background: '#fdfdfd',
                  touchAction: 'none',
                  display: 'block',
                  margin: '0',
                  maxWidth: '100%',
                  maxHeight: '100%',
                  width: '100%',
                  height: '100%',
                  userSelect: 'none',
                  WebkitUserSelect: 'none',
                  WebkitTouchCallout: 'none',
                  boxSizing: 'border-box',
                  padding: '0',
                }}
              >
        {/* Arrow marker definition for approach indicators */}
        <defs>
          <marker
            id="arrowhead"
            markerWidth="10"
            markerHeight="10"
            refX="9"
            refY="3"
            orient="auto"
          >
            <polygon points="0 0, 10 3, 0 6" fill="#28a745" />
          </marker>
        </defs>
        {/* Arena background - grass/sand surface */}
        <rect
          x="0"
          y="0"
          width={course.arena.width}
          height={course.arena.height}
          fill="#E8F5E9"
          opacity="0.3"
        />
        
        {/* Grid lines for reference (subtle) */}
        {!gameStarted && Array.from({ length: 14 }).map((_, i) => (
          <g key={`grid-${i}`} opacity="0.1">
            <line
              x1={i * (course.arena.width / 13)}
              y1={0}
              x2={i * (course.arena.width / 13)}
              y2={course.arena.height}
              stroke="#666"
              strokeWidth="1"
            />
          </g>
        ))}
        {!gameStarted && Array.from({ length: 10 }).map((_, i) => (
          <g key={`grid-y-${i}`} opacity="0.1">
            <line
              x1={0}
              y1={i * (course.arena.height / 9)}
              x2={course.arena.width}
              y2={i * (course.arena.height / 9)}
              stroke="#666"
              strokeWidth="1"
            />
          </g>
        ))}

 

        {/* Drawn path - smooth and realistic like FEI animations */}
        {path.length > 1 && (
          <polyline
            points={path.map((p) => `${p.x},${p.y}`).join(' ')}
            fill="none"
            stroke="#1976D2"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.9"
          />
        )}

        {/* Obstacles */}
        {course.obstacles.map((obs) => {
          // Use stored rotation angle or calculate from approach direction
          const obsIndex = course.correctOrder.indexOf(obs.id);
          let approachDx = 0, approachDy = 0;
          
          // Use stored jumpDirection if available, otherwise calculate from approach
          let jumpDir = obs.jumpDirection;
          if (!jumpDir) {
            // Fallback: calculate from approach
            if (obsIndex > 0) {
              const prevId = course.correctOrder[obsIndex - 1];
              const prevObs = course.obstacles.find((o) => o.id === prevId);
              if (prevObs) {
                approachDx = obs.x - prevObs.x;
                approachDy = obs.y - prevObs.y;
              }
            } else {
              // First obstacle - approach from start
              const startMidX = (course.startLine.x1 + course.startLine.x2) / 2;
              const startMidY = (course.startLine.y1 + course.startLine.y2) / 2;
              approachDx = obs.x - startMidX;
              approachDy = obs.y - startMidY;
            }
          }
          
          // Use stored angle or calculate from approach
          const rotationAngle = obs.angle !== undefined 
            ? obs.angle 
            : (Math.atan2(approachDy, approachDx) * 180 / Math.PI) + 90;
          
          // Calculate arrow direction from jumpDirection
          const directionToAngle = {
            'N': 90, 'S': 270, 'E': 0, 'W': 180,
            'NE': 45, 'NW': 135, 'SE': 315, 'SW': 225,
            'NNE': 67.5, 'ENE': 22.5, 'ESE': 337.5, 'SSE': 292.5,
            'SSW': 247.5, 'WSW': 202.5, 'WNW': 157.5, 'NNW': 112.5
          };
          
          // Get arrow direction from jumpDirection or calculate from approach
          let arrowAngle = 0;
          if (jumpDir && directionToAngle[jumpDir.toUpperCase()] !== undefined) {
            arrowAngle = directionToAngle[jumpDir.toUpperCase()];
          } else if (approachDx !== 0 || approachDy !== 0) {
            // Calculate from approach vector
            arrowAngle = Math.atan2(-approachDy, approachDx) * 180 / Math.PI;
            if (arrowAngle < 0) arrowAngle += 360;
          }
          
          // Convert angle to direction vector for arrow
          // Arrow should point FROM the jumpDirection TO the obstacle
          // directionToAngle uses: E=0°, N=90°, W=180°, S=270° (from atan2(-dy, dx))
          // In screen coords: E=(1,0), N=(0,-1), W=(-1,0), S=(0,1)
          const arrowAngleRad = arrowAngle * Math.PI / 180;
          // Convert from compass angle to screen coordinate vector
          // For E (0°): cos(0)=1, sin(0)=0 → (1,0) in screen = right
          // For N (90°): cos(90)=0, sin(90)=1 → but N is up, so we need (0,-1) in screen
          // So we use: x = cos(angle), y = -sin(angle) for screen coords
          const approachNormX = Math.cos(arrowAngleRad);
          const approachNormY = -Math.sin(arrowAngleRad); // Negative because screen Y increases downward
          
          return (
            <g key={obs.id}>
              {/* Obstacle rotated based on stored angle - FEI style */}
              <g transform={`translate(${obs.x}, ${obs.y}) rotate(${rotationAngle})`}>
                {obs.type === 'vertical' && (
                  <>
                    {/* Main rail - thicker, more realistic */}
                    <line
                      x1={-25}
                      y1={0}
                      x2={25}
                      y2={0}
                      stroke="#5D4037"
                      strokeWidth="8"
                      strokeLinecap="round"
                    />
                    {/* Support standards (wings) */}
                    <rect x={-28} y={-3} width="6" height="6" fill="#8D6E63" rx="1" />
                    <rect x={22} y={-3} width="6" height="6" fill="#8D6E63" rx="1" />
                    {/* Ground shadow */}
                    <ellipse cx={0} cy={4} rx={28} ry={4} fill="#9E9E9E" opacity="0.2" />
                  </>
                )}
                {obs.type === 'oxer' && (
                  <>
                    {/* Front rail */}
                    <line
                      x1={-25}
                      y1={0}
                      x2={25}
                      y2={0}
                      stroke="#5D4037"
                      strokeWidth="8"
                      strokeLinecap="round"
                    />
                    {/* Back rail */}
                    <line
                      x1={-25}
                      y1={12}
                      x2={25}
                      y2={12}
                      stroke="#5D4037"
                      strokeWidth="8"
                      strokeLinecap="round"
                    />
                    {/* Support standards */}
                    <rect x={-28} y={-3} width="6" height="18" fill="#8D6E63" rx="1" />
                    <rect x={22} y={-3} width="6" height="18" fill="#8D6E63" rx="1" />
                    {/* Ground shadow */}
                    <ellipse cx={0} cy={16} rx={28} ry={5} fill="#9E9E9E" opacity="0.2" />
                  </>
                )}
                {obs.type === 'liverpool' && (
                  <>
                    {/* Water tray (blue rectangle) - more realistic */}
                    <rect
                      x={-30}
                      y={6}
                      width={60}
                      height={10}
                      fill="#2196F3"
                      stroke="#1565C0"
                      strokeWidth="2"
                      opacity="0.85"
                      rx="2"
                    />
                    {/* Water ripple effect */}
                    <line
                      x1={-25}
                      y1={9}
                      x2={25}
                      y2={9}
                      stroke="#64B5F6"
                      strokeWidth="1.5"
                      opacity="0.7"
                    />
                    <line
                      x1={-20}
                      y1={11}
                      x2={20}
                      y2={11}
                      stroke="#90CAF9"
                      strokeWidth="1"
                      opacity="0.5"
                    />
                    {/* Main rail in middle of water */}
                    <line
                      x1={-25}
                      y1={11}
                      x2={25}
                      y2={11}
                      stroke="#5D4037"
                      strokeWidth="8"
                      strokeLinecap="round"
                    />
                    {/* Support standards */}
                    <rect x={-28} y={8} width="6" height="6" fill="#8D6E63" rx="1" />
                    <rect x={22} y={8} width="6" height="6" fill="#8D6E63" rx="1" />
                    {/* Ground shadow */}
                    <ellipse cx={0} cy={18} rx={32} ry={5} fill="#9E9E9E" opacity="0.2" />
                  </>
                )}
                {obs.type === 'triple-bar' && (
                  <>
                    {/* Bottom rail */}
                    <line
                      x1={-25}
                      y1={0}
                      x2={25}
                      y2={0}
                      stroke="#5D4037"
                      strokeWidth="8"
                      strokeLinecap="round"
                    />
                    {/* Middle rail */}
                    <line
                      x1={-25}
                      y1={8}
                      x2={25}
                      y2={8}
                      stroke="#5D4037"
                      strokeWidth="8"
                      strokeLinecap="round"
                    />
                    {/* Top rail */}
                    <line
                      x1={-25}
                      y1={16}
                      x2={25}
                      y2={16}
                      stroke="#5D4037"
                      strokeWidth="8"
                      strokeLinecap="round"
                    />
                    {/* Support standards */}
                    <rect x={-28} y={-3} width="6" height="22" fill="#8D6E63" rx="1" />
                    <rect x={22} y={-3} width="6" height="22" fill="#8D6E63" rx="1" />
                    {/* Ground shadow */}
                    <ellipse cx={0} cy={20} rx={28} ry={5} fill="#9E9E9E" opacity="0.2" />
                  </>
                )}
                {obs.type === 'wall' && (
                  <>
                    {/* Wall base */}
                    <rect
                      x={-30}
                      y={-8}
                      width={60}
                      height={16}
                      fill="#8D6E63"
                      stroke="#5D4037"
                      strokeWidth="2"
                      rx="1"
                    />
                    {/* Wall top coping */}
                    <rect
                      x={-32}
                      y={-10}
                      width={64}
                      height={4}
                      fill="#A1887F"
                      rx="1"
                    />
                    {/* Wall texture lines */}
                    <line x1={-25} y1={-6} x2={-25} y2={6} stroke="#6D4C41" strokeWidth="1" opacity="0.3" />
                    <line x1={-15} y1={-6} x2={-15} y2={6} stroke="#6D4C41" strokeWidth="1" opacity="0.3" />
                    <line x1={-5} y1={-6} x2={-5} y2={6} stroke="#6D4C41" strokeWidth="1" opacity="0.3" />
                    <line x1={5} y1={-6} x2={5} y2={6} stroke="#6D4C41" strokeWidth="1" opacity="0.3" />
                    <line x1={15} y1={-6} x2={15} y2={6} stroke="#6D4C41" strokeWidth="1" opacity="0.3" />
                    <line x1={25} y1={-6} x2={25} y2={6} stroke="#6D4C41" strokeWidth="1" opacity="0.3" />
                    {/* Ground shadow */}
                    <ellipse cx={0} cy={10} rx={35} ry={6} fill="#9E9E9E" opacity="0.2" />
                  </>
                )}
              </g>
              
              {/* Direction arrow - same style as CourseBuilder (only before game starts) */}
              {!gameStarted && jumpDir && (() => {
                const directionToAngle = {
                  'N': 90, 'S': 270, 'E': 0, 'W': 180,
                  'NE': 45, 'NW': 135, 'SE': 315, 'SW': 225,
                  'NNE': 67.5, 'ENE': 22.5, 'ESE': 337.5, 'SSE': 292.5,
                  'SSW': 247.5, 'WSW': 202.5, 'WNW': 157.5, 'NNW': 112.5
                };
                const compassAngle = directionToAngle[jumpDir.toUpperCase()] || 0;
                // Convert compass angle to rotation for upward-pointing arrow
                const arrowRotation = ((compassAngle - 90) + 360) % 360;
                return (
                  <g transform={`translate(${obs.x}, ${obs.y})`}>
                    <g transform={`translate(0, 35) rotate(${arrowRotation})`}>
                      {/* Improved arrow design - modern chevron style (same as CourseBuilder) */}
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
                );
              })()}
            </g>
          );
        })}

{/* Route preview - FEI curved style */}
{!gameStarted && course.routePath && (
  <path
    d={course.routePath}
    fill="none"
    stroke="#7E57C2"
    strokeWidth="3"
    strokeDasharray="8,6"
    strokeLinecap="round"
    strokeLinejoin="round"
    opacity="0.75"
  />
)}

        {/* Obstacle numbers - FEI style, only shown before game starts */}
        {!gameStarted &&
          course.obstacles.map((obs) => {
            // Use stored angle or calculate from approach direction
            const obsIndex = course.correctOrder.indexOf(obs.id);
            let approachDx = 0, approachDy = 0;
            
            if (obsIndex > 0) {
              const prevId = course.correctOrder[obsIndex - 1];
              const prevObs = course.obstacles.find((o) => o.id === prevId);
              if (prevObs) {
                approachDx = obs.x - prevObs.x;
                approachDy = obs.y - prevObs.y;
              }
            } else {
              const startMidX = (course.startLine.x1 + course.startLine.x2) / 2;
              const startMidY = (course.startLine.y1 + course.startLine.y2) / 2;
              approachDx = obs.x - startMidX;
              approachDy = obs.y - startMidY;
            }
            
            // Calculate rotation angle
            const rotationAngle = obs.angle !== undefined 
              ? obs.angle 
              : (Math.atan2(approachDy, approachDx) * 180 / Math.PI) + 90;
            
            // Position number above obstacle (perpendicular to obstacle)
            const perpAngleRad = (rotationAngle - 90) * Math.PI / 180;
            const numberOffset = 35;
            const numberX = obs.x - Math.cos(perpAngleRad) * numberOffset;
            const numberY = obs.y - Math.sin(perpAngleRad) * numberOffset;
            
            return (
              <g key={obs.id}>
                {/* Background circle for number */}
                <circle
                  cx={numberX}
                  cy={numberY}
                  r="14"
                  fill="#FFFFFF"
                  stroke="#1976D2"
                  strokeWidth="2"
                  opacity="0.95"
                />
                <text
                  x={numberX}
                  y={numberY + 5}
                  textAnchor="middle"
                  fontSize="18"
                  fontWeight="bold"
                  fill="#1976D2"
                  style={{ pointerEvents: 'none', fontFamily: 'Arial, sans-serif' }}
                >
                  {obs.id}
                </text>
              </g>
            );
          })}

        {/* START line with flags */}
        <g>
          <line
            x1={course.startLine.x1}
            y1={course.startLine.y1}
            x2={course.startLine.x2}
            y2={course.startLine.y2}
            stroke="#4CAF50"
            strokeWidth="8"
            strokeLinecap="round"
          />
          {/* Start flag */}
          <circle cx={course.startLine.x1} cy={(course.startLine.y1 + course.startLine.y2) / 2} r="8" fill="#4CAF50" />
          <text
            x={course.startLine.x1}
            y={(course.startLine.y1 + course.startLine.y2) / 2 - 20}
            textAnchor="middle"
            fontSize="14"
            fontWeight="bold"
            fill="#4CAF50"
          >
            START
          </text>
        </g>

{/* FINISH line with flag on right and text next to line */}
<g>
  {/* Vertical finish line */}
  <line
    x1={course.finishLine.x1}
    y1={course.finishLine.y1}
    x2={course.finishLine.x2}
    y2={course.finishLine.y2}
    stroke="#F44336"
    strokeWidth="8"
    strokeLinecap="round"
  />
  {/* Dot flag on right end of the line */}
  <circle 
    cx={course.finishLine.x2}  // right end
    cy={course.finishLine.y2}  
    r="8" 
    fill="#F44336" 
  />
  {/* FINISH text next to line (right of dot) */}
  <text
    x={course.finishLine.x2 + 12} // slightly right to dot
    y={course.finishLine.y2 + 5}  // vertically aligned with dot
    textAnchor="start"
    fontSize="14"
    fontWeight="bold"
    fill="#F44336"
  >
    FINISH
  </text>
</g>
              </svg>
            </div>
          </div>

          {/* Side panel with game info */}
          <div className="game-side-panel">
            <div className="game-header-compact">
              <h2>{course.name}</h2>
              {playerName && <p className="player-name">Rider: {playerName}</p>}
            </div>
            
            {/* Status section - only show when game is started or completed */}
            {(gameStarted || completed) && (
              <div className="game-status-compact">
                <h3 className={completed ? (message.includes('🎉') ? 'success-message' : 'error-message') : 'info-message'}>
                  {message}
                </h3>
                {!completed && crossedStart && (
                  <p className="progress-text">
                    Progress: {currentIndex} / {course.correctOrder.length} obstacles
                  </p>
                )}
                {crossedStart && (
                  <div className="timer-display">
                    <span className="timer-label">Time:</span>
                    <span className="timer-value">{formatTime(elapsedTime)}</span>
                  </div>
                )}
              </div>
            )}

            {completed && crossedFinish && (
              <div className="final-time-display">
                <p className="final-time-label">Final Time:</p>
                <p className="final-time-value">{formatTime(elapsedTime)}</p>
              </div>
            )}
            
            {completed && (
              <div className="button-group">
                <button onClick={resetGame} className="btn-primary">
                  Play Again
                </button>
                <button 
                  onClick={() => window.location.href = '/game'} 
                  className="btn-secondary"
                >
                  Back to Home
                </button>
              </div>
            )}
            
            {!gameStarted && (
              <div className="button-group" style={{ marginTop: 'auto' }}>
                <button onClick={handleStartButton} className="btn-primary">
                  START
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div
          style={{
            touchAction: 'none',
            WebkitTouchCallout: 'none',
            userSelect: 'none',
            WebkitUserSelect: 'none',
            overflow: 'hidden',
          }}
        >
          <svg
            ref={svgRef}
            width={isMobile ? '100%' : course.arena.width}
            height={isMobile ? '100%' : course.arena.height}
            viewBox={`0 0 ${course.arena.width} ${course.arena.height}`}
            preserveAspectRatio="xMidYMid meet"
            className="arena"
            onPointerMove={handleMove}
            onPointerDown={(e) => {
              if (gameStarted && !completed) {
                e.preventDefault();
                handleMove(e);
              }
            }}
            onTouchStart={(e) => {
              if (gameStarted && !completed) {
                e.preventDefault();
                e.stopPropagation();
                handleMove(e);
              }
            }}
            onTouchMove={(e) => {
              if (gameStarted && !completed) {
                e.preventDefault();
                e.stopPropagation();
                handleMove(e);
              }
            }}
            onTouchEnd={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onMouseMove={(e) => {
              if (gameStarted && !completed) {
                handleMove(e);
              }
            }}
            onMouseDown={(e) => {
              if (gameStarted && !completed) {
                e.preventDefault();
                handleMove(e);
              }
            }}
            style={{
              border: '2px solid #333',
              background: '#fdfdfd',
              touchAction: 'none',
              display: 'block',
              margin: '20px auto',
              maxWidth: '100%',
              maxHeight: 'auto',
              width: 'auto',
              height: 'auto',
              userSelect: 'none',
              WebkitUserSelect: 'none',
              WebkitTouchCallout: 'none',
              boxSizing: 'border-box',
            }}
          >
            {/* Arrow marker definition for approach indicators */}
            <defs>
              <marker
                id="arrowhead-preview"
                markerWidth="10"
                markerHeight="10"
                refX="9"
                refY="3"
                orient="auto"
              >
                <polygon points="0 0, 10 3, 0 6" fill="#28a745" />
              </marker>
            </defs>
            {/* Arena background - grass/sand surface */}
            <rect
              x="0"
              y="0"
              width={course.arena.width}
              height={course.arena.height}
              fill="#E8F5E9"
              opacity="0.3"
            />
            
            {/* Grid lines for reference (subtle) */}
            {Array.from({ length: 14 }).map((_, i) => (
              <g key={`grid-${i}`} opacity="0.1">
                <line
                  x1={i * (course.arena.width / 13)}
                  y1={0}
                  x2={i * (course.arena.width / 13)}
                  y2={course.arena.height}
                  stroke="#666"
                  strokeWidth="1"
                />
              </g>
            ))}
            {Array.from({ length: 10 }).map((_, i) => (
              <g key={`grid-y-${i}`} opacity="0.1">
                <line
                  x1={0}
                  y1={i * (course.arena.height / 9)}
                  x2={course.arena.width}
                  y2={i * (course.arena.height / 9)}
                  stroke="#666"
                  strokeWidth="1"
                />
              </g>
            ))}

            {/* Route preview - FEI curved style */}
            {course.routePath && (
              <path
                d={course.routePath}
                fill="none"
                stroke="#7E57C2"
                strokeWidth="3"
                strokeDasharray="8,6"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.75"
              />
            )}

            {/* Obstacles */}
            {course.obstacles.map((obs) => {
              const obsIndex = course.correctOrder.indexOf(obs.id);
              let approachDx = 0, approachDy = 0;
              
              if (obsIndex > 0) {
                const prevId = course.correctOrder[obsIndex - 1];
                const prevObs = course.obstacles.find((o) => o.id === prevId);
                if (prevObs) {
                  approachDx = obs.x - prevObs.x;
                  approachDy = obs.y - prevObs.y;
                }
              } else {
                const startMidX = (course.startLine.x1 + course.startLine.x2) / 2;
                const startMidY = (course.startLine.y1 + course.startLine.y2) / 2;
                approachDx = obs.x - startMidX;
                approachDy = obs.y - startMidY;
              }
              
              const rotationAngle = obs.angle !== undefined 
                ? obs.angle 
                : (Math.atan2(approachDy, approachDx) * 180 / Math.PI) + 90;
              
              const jumpDir = obs.jumpDirection;
              
              return (
                <g key={obs.id}>
                  {/* Obstacle rotated based on stored angle - FEI style */}
                  <g transform={`translate(${obs.x}, ${obs.y}) rotate(${rotationAngle})`}>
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
                        <line x1={-25} y1={0} x2={25} y2={0} stroke="#5D4037" strokeWidth="8" strokeLinecap="round" />
                        <line x1={-25} y1={12} x2={25} y2={12} stroke="#5D4037" strokeWidth="8" strokeLinecap="round" />
                        <rect x={-28} y={-3} width="6" height="18" fill="#8D6E63" rx="1" />
                        <rect x={22} y={-3} width="6" height="18" fill="#8D6E63" rx="1" />
                        <ellipse cx={0} cy={16} rx={28} ry={5} fill="#9E9E9E" opacity="0.2" />
                      </>
                    )}
                    {obs.type === 'liverpool' && (
                      <>
                        <rect x={-30} y={6} width={60} height={10} fill="#2196F3" stroke="#1565C0" strokeWidth="2" opacity="0.85" rx="2" />
                        <line x1={-25} y1={9} x2={25} y2={9} stroke="#64B5F6" strokeWidth="1.5" opacity="0.7" />
                        <line x1={-20} y1={11} x2={20} y2={11} stroke="#90CAF9" strokeWidth="1" opacity="0.5" />
                        <line x1={-25} y1={11} x2={25} y2={11} stroke="#5D4037" strokeWidth="8" strokeLinecap="round" />
                        <rect x={-28} y={8} width="6" height="6" fill="#8D6E63" rx="1" />
                        <rect x={22} y={8} width="6" height="6" fill="#8D6E63" rx="1" />
                        <ellipse cx={0} cy={18} rx={32} ry={5} fill="#9E9E9E" opacity="0.2" />
                      </>
                    )}
                    {obs.type === 'triple-bar' && (
                      <>
                        <line x1={-25} y1={0} x2={25} y2={0} stroke="#5D4037" strokeWidth="8" strokeLinecap="round" />
                        <line x1={-25} y1={8} x2={25} y2={8} stroke="#5D4037" strokeWidth="8" strokeLinecap="round" />
                        <line x1={-25} y1={16} x2={25} y2={16} stroke="#5D4037" strokeWidth="8" strokeLinecap="round" />
                        <rect x={-28} y={-3} width="6" height="22" fill="#8D6E63" rx="1" />
                        <rect x={22} y={-3} width="6" height="22" fill="#8D6E63" rx="1" />
                        <ellipse cx={0} cy={20} rx={28} ry={5} fill="#9E9E9E" opacity="0.2" />
                      </>
                    )}
                    {obs.type === 'wall' && (
                      <>
                        <rect x={-30} y={-8} width={60} height={16} fill="#8D6E63" stroke="#5D4037" strokeWidth="2" rx="1" />
                        <rect x={-32} y={-10} width={64} height={4} fill="#A1887F" rx="1" />
                        <line x1={-25} y1={-6} x2={-25} y2={6} stroke="#6D4C41" strokeWidth="1" opacity="0.3" />
                        <line x1={-15} y1={-6} x2={-15} y2={6} stroke="#6D4C41" strokeWidth="1" opacity="0.3" />
                        <line x1={-5} y1={-6} x2={-5} y2={6} stroke="#6D4C41" strokeWidth="1" opacity="0.3" />
                        <line x1={5} y1={-6} x2={5} y2={6} stroke="#6D4C41" strokeWidth="1" opacity="0.3" />
                        <line x1={15} y1={-6} x2={15} y2={6} stroke="#6D4C41" strokeWidth="1" opacity="0.3" />
                        <line x1={25} y1={-6} x2={25} y2={6} stroke="#6D4C41" strokeWidth="1" opacity="0.3" />
                        <ellipse cx={0} cy={10} rx={35} ry={6} fill="#9E9E9E" opacity="0.2" />
                      </>
                    )}
                  </g>
                  
                  {/* Direction arrow */}
                  {jumpDir && (() => {
                    const directionToAngle = {
                      'N': 90, 'S': 270, 'E': 0, 'W': 180,
                      'NE': 45, 'NW': 135, 'SE': 315, 'SW': 225,
                      'NNE': 67.5, 'ENE': 22.5, 'ESE': 337.5, 'SSE': 292.5,
                      'SSW': 247.5, 'WSW': 202.5, 'WNW': 157.5, 'NNW': 112.5
                    };
                    const compassAngle = directionToAngle[jumpDir.toUpperCase()] || 0;
                    const arrowRotation = ((compassAngle - 90) + 360) % 360;
                    return (
                      <g transform={`translate(${obs.x}, ${obs.y})`}>
                        <g transform={`translate(0, 35) rotate(${arrowRotation})`}>
                          <path
                            d="M 0,-18 L -6,-8 L -2,-8 L -2,0 L 2,0 L 2,-8 L 6,-8 Z"
                            fill="#1976D2"
                            stroke="#0d47a1"
                            strokeWidth="1"
                            strokeLinejoin="round"
                            style={{ cursor: 'default', pointerEvents: 'none' }}
                          />
                          <line x1="0" y1="0" x2="0" y2="-8" stroke="#1976D2" strokeWidth="2.5" strokeLinecap="round" />
                        </g>
                      </g>
                    );
                  })()}
                  
                  {/* Obstacle number */}
                  {(() => {
                    const perpAngleRad = (rotationAngle - 90) * Math.PI / 180;
                    const numberOffset = 35;
                    const numberX = obs.x - Math.cos(perpAngleRad) * numberOffset;
                    const numberY = obs.y - Math.sin(perpAngleRad) * numberOffset;
                    return (
                      <g>
                        <circle cx={numberX} cy={numberY} r="14" fill="#FFFFFF" stroke="#1976D2" strokeWidth="2" opacity="0.95" />
                        <text
                          x={numberX}
                          y={numberY + 5}
                          textAnchor="middle"
                          fontSize="18"
                          fontWeight="bold"
                          fill="#1976D2"
                          style={{ pointerEvents: 'none', fontFamily: 'Arial, sans-serif' }}
                        >
                          {obs.id}
                        </text>
                      </g>
                    );
                  })()}
                </g>
              );
            })}

            {/* START line with flags */}
            <g>
              <line
                x1={course.startLine.x1}
                y1={course.startLine.y1}
                x2={course.startLine.x2}
                y2={course.startLine.y2}
                stroke="#4CAF50"
                strokeWidth="8"
                strokeLinecap="round"
              />
              <circle cx={course.startLine.x1} cy={(course.startLine.y1 + course.startLine.y2) / 2} r="8" fill="#4CAF50" />
              <text
                x={course.startLine.x1}
                y={(course.startLine.y1 + course.startLine.y2) / 2 - 20}
                textAnchor="middle"
                fontSize="14"
                fontWeight="bold"
                fill="#4CAF50"
              >
                START
              </text>
            </g>

            {/* FINISH line with flag */}
            <g>
              <line
                x1={course.finishLine.x1}
                y1={course.finishLine.y1}
                x2={course.finishLine.x2}
                y2={course.finishLine.y2}
                stroke="#F44336"
                strokeWidth="8"
                strokeLinecap="round"
              />
              <circle 
                cx={course.finishLine.x2}
                cy={course.finishLine.y2}
                r="8" 
                fill="#F44336" 
              />
              <text
                x={course.finishLine.x2 + 12}
                y={course.finishLine.y2 + 5}
                textAnchor="start"
                fontSize="14"
                fontWeight="bold"
                fill="#F44336"
              >
                FINISH
              </text>
            </g>
          </svg>
        </div>
      )}

      {/* Regular status - only shown when game not started and NOT on mobile */}
      {!gameStarted && !isMobile && (
        <div className="game-status">
          <p className="info-message">Press START to begin</p>
        </div>
      )}
    </div>
  );
}
