// Utility to load course data from JSON files
import feiCourse1 from '../data/feiCourse1.json';
import feiCourse2 from '../data/feiCourse2.json';
import feiCourse3 from '../data/feiCourse3.json';
import feiWorldChallenge2020 from '../data/feiWorldChallenge2020.json';
import feiWorldChallenge2025 from '../data/feiWorldChallenge2025.json';
import carolinaHorsePark from '../data/carolinaHorsePark.json';

// Built-in courses
const builtInCourses = {
  'fei-1': feiCourse1,
  'fei-2': feiCourse2,
  'fei-3': feiCourse3,
  'fei-world-2020': feiWorldChallenge2020,
  'fei-world-2025': feiWorldChallenge2025,
  'carolina-horse-park': carolinaHorsePark,
};

// Load custom courses from API
export const getCustomCourses = async () => {
  try {
    const response = await fetch('/api/courses');
    if (!response.ok) throw new Error('Failed to fetch courses');
    return await response.json();
  } catch (error) {
    console.error('Error loading custom courses:', error);
    return {};
  }
};

// Get all courses (built-in + custom) - only active courses
export const getAllCourses = async () => {
  const customCourses = typeof window !== 'undefined' ? await getCustomCourses() : {};
  const allCourses = {
    ...builtInCourses,
    ...customCourses,
  };
  
  // Filter to only show active courses (isActive !== false)
  const activeCourses = {};
  Object.keys(allCourses).forEach(courseId => {
    const course = allCourses[courseId];
    // Built-in courses are always active (no isActive field)
    // Custom courses need to have isActive !== false
    if (!courseId.startsWith('custom-') || course.isActive !== false) {
      activeCourses[courseId] = course;
    }
  });
  
  return activeCourses;
};

// Get all courses including inactive (for admin)
export const getAllCoursesAdmin = async () => {
  const customCourses = typeof window !== 'undefined' ? await getCustomCourses() : {};
  return {
    ...builtInCourses,
    ...customCourses,
  };
};

// Get a specific course by ID
export const getCourseById = async (courseId) => {
  const allCourses = await getAllCourses();
  return allCourses[courseId] || null;
};

// Save custom course via API
export const saveCustomCourse = async (course) => {
  if (typeof window === 'undefined') return false;
  
  try {
    const response = await fetch('/api/courses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(course),
    });
    if (!response.ok) throw new Error('Failed to save course');
    const result = await response.json();
    return result.success;
  } catch (error) {
    console.error('Error saving custom course:', error);
    return false;
  }
};

// Export course as JSON file (for saving to data folder)
export const exportCourseAsJSON = (course) => {
  if (typeof window === 'undefined') return;
  
  const jsonString = JSON.stringify(course, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${course.id}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

