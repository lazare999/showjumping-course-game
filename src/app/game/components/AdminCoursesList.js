'use client';

import { useState, useEffect } from 'react';
import { getAllCoursesAdmin } from '../utils/courseLoader';
import '../styles/game.css';

export default function AdminCoursesList({ onEditCourse, onCourseSaved }) {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadCourses = async () => {
    setLoading(true);
    try {
      const allCourses = await getAllCoursesAdmin();
      const courseList = Object.values(allCourses).map(course => ({
        id: course.id,
        name: course.name,
        isActive: course.isActive !== false, // Default to true for built-in courses
        isCustom: course.id.startsWith('custom-'),
      }));
      setCourses(courseList);
    } catch (error) {
      console.error('Error loading courses:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCourses();
  }, [onCourseSaved]);

  const handleDelete = async (courseId) => {
    if (!confirm(`Are you sure you want to delete "${courses.find(c => c.id === courseId)?.name}"?`)) {
      return;
    }

    try {
      const response = await fetch(`/api/courses?id=${courseId}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete course');
      await loadCourses();
    } catch (error) {
      console.error('Error deleting course:', error);
      alert('Failed to delete course');
    }
  };

  const handleToggleActive = async (courseId) => {
    try {
      // Get the current course data
      const response = await fetch('/api/courses');
      if (!response.ok) throw new Error('Failed to fetch courses');
      const allCourses = await response.json();
      const course = allCourses[courseId];
      
      if (!course) {
        alert('Course not found');
        return;
      }

      // Toggle isActive
      course.isActive = !course.isActive;

      // Update course
      const updateResponse = await fetch('/api/courses', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(course),
      });
      
      if (!updateResponse.ok) throw new Error('Failed to update course');
      await loadCourses();
    } catch (error) {
      console.error('Error toggling course active status:', error);
      alert('Failed to update course');
    }
  };

  if (loading) {
    return <div style={{ padding: '20px', textAlign: 'center' }}>Loading courses...</div>;
  }

  return (
    <div style={{ marginBottom: '30px' }}>
      <h2 style={{ marginBottom: '20px', color: '#333' }}>Courses Management</h2>
      <div style={{ 
        background: '#fff', 
        borderRadius: '8px', 
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
        overflow: 'hidden'
      }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: '#f5f5f5', borderBottom: '2px solid #ddd' }}>
              <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600' }}>Name</th>
              <th style={{ padding: '12px', textAlign: 'center', fontWeight: '600' }}>Type</th>
              <th style={{ padding: '12px', textAlign: 'center', fontWeight: '600' }}>Status</th>
              <th style={{ padding: '12px', textAlign: 'center', fontWeight: '600' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {courses.length === 0 ? (
              <tr>
                <td colSpan="4" style={{ padding: '20px', textAlign: 'center', color: '#666' }}>
                  No courses found
                </td>
              </tr>
            ) : (
              courses.map((course) => (
                <tr 
                  key={course.id} 
                  style={{ 
                    borderBottom: '1px solid #eee',
                    background: course.isActive ? '#fff' : '#f9f9f9'
                  }}
                >
                  <td style={{ padding: '12px', fontWeight: '500' }}>{course.name}</td>
                  <td style={{ padding: '12px', textAlign: 'center' }}>
                    <span style={{ 
                      padding: '4px 8px', 
                      borderRadius: '4px',
                      background: course.isCustom ? '#e3f2fd' : '#fff3e0',
                      color: course.isCustom ? '#1976d2' : '#f57c00',
                      fontSize: '12px',
                      fontWeight: '500'
                    }}>
                      {course.isCustom ? 'Custom' : 'Built-in'}
                    </span>
                  </td>
                  <td style={{ padding: '12px', textAlign: 'center' }}>
                    <button
                      onClick={() => handleToggleActive(course.id)}
                      disabled={!course.isCustom}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '4px',
                        border: 'none',
                        background: course.isActive ? '#4caf50' : '#9e9e9e',
                        color: '#fff',
                        cursor: course.isCustom ? 'pointer' : 'not-allowed',
                        fontSize: '12px',
                        fontWeight: '500',
                        opacity: course.isCustom ? 1 : 0.6,
                      }}
                    >
                      {course.isActive ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                  <td style={{ padding: '12px', textAlign: 'center' }}>
                    <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                      {course.isCustom && (
                        <>
                          <button
                            onClick={() => onEditCourse(course.id)}
                            style={{
                              padding: '6px 12px',
                              borderRadius: '4px',
                              border: '1px solid #0275d8',
                              background: '#fff',
                              color: '#0275d8',
                              cursor: 'pointer',
                              fontSize: '12px',
                            }}
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(course.id)}
                            style={{
                              padding: '6px 12px',
                              borderRadius: '4px',
                              border: 'none',
                              background: '#dc3545',
                              color: '#fff',
                              cursor: 'pointer',
                              fontSize: '12px',
                            }}
                          >
                            Delete
                          </button>
                        </>
                      )}
                      {!course.isCustom && (
                        <span style={{ color: '#999', fontSize: '12px' }}>Read-only</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}


