'use client';

import { useState } from 'react';
import CourseBuilder from '../game/components/CourseBuilder';
import AdminCoursesList from '../game/components/AdminCoursesList';
import '../game/styles/game.css';

export default function AddCoursePage() {
  const [editingCourseId, setEditingCourseId] = useState(null);
  const [showBuilder, setShowBuilder] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleEditCourse = (courseId) => {
    setEditingCourseId(courseId);
    setShowBuilder(true);
  };

  const handleNewCourse = () => {
    setEditingCourseId(null);
    setShowBuilder(true);
  };

  const handleCourseSaved = () => {
    setShowBuilder(false);
    setEditingCourseId(null);
    setRefreshKey(prev => prev + 1);
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '20px' }}>
      <h1 style={{ marginBottom: '30px', color: '#333' }}>Course Management</h1>
      
      {!showBuilder ? (
        <>
          <div style={{ marginBottom: '20px' }}>
            <button 
              onClick={handleNewCourse} 
              className="btn-primary"
              style={{ marginBottom: '20px' }}
            >
              + Add New Course
            </button>
          </div>
          <AdminCoursesList 
            onEditCourse={handleEditCourse}
            onCourseSaved={refreshKey}
          />
        </>
      ) : (
        <div>
          <div style={{ marginBottom: '20px' }}>
            <button 
              onClick={() => {
                setShowBuilder(false);
                setEditingCourseId(null);
              }}
              className="btn-secondary"
              style={{ marginRight: '10px' }}
            >
              ← Back to Course List
            </button>
          </div>
          <CourseBuilder 
            courseId={editingCourseId}
            onSave={handleCourseSaved}
            onCancel={() => {
              setShowBuilder(false);
              setEditingCourseId(null);
            }}
          />
        </div>
      )}
    </div>
  );
}
