import { getAllCourses, insertCourse, deleteCourse, updateCourse, getCourseById } from './db.js';

export async function GET() {
  try {
    const courses = {};
    const rows = getAllCourses.all();
    rows.forEach(row => {
      courses[row.id] = JSON.parse(row.data);
    });
    return Response.json(courses);
  } catch (error) {
    console.error('Error reading courses:', error);
    return Response.json({}, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const course = await request.json();
    // Ensure isActive defaults to true if not provided
    if (course.isActive === undefined) {
      course.isActive = true;
    }
    insertCourse.run(course.id, course.name, JSON.stringify(course), course.isActive ? 1 : 0);
    return Response.json({ success: true });
  } catch (error) {
    console.error('Error saving course:', error);
    return Response.json({ error: 'Failed to save course' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return Response.json({ error: 'Course ID is required' }, { status: 400 });
    }
    deleteCourse.run(id);
    return Response.json({ success: true });
  } catch (error) {
    console.error('Error deleting course:', error);
    return Response.json({ error: 'Failed to delete course' }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const course = await request.json();
    if (!course.id) {
      return Response.json({ error: 'Course ID is required' }, { status: 400 });
    }
    // Ensure isActive defaults to true if not provided
    const isActive = course.isActive !== undefined ? (course.isActive ? 1 : 0) : 1;
    updateCourse.run(course.name, JSON.stringify(course), isActive, course.id);
    return Response.json({ success: true });
  } catch (error) {
    console.error('Error updating course:', error);
    return Response.json({ error: 'Failed to update course' }, { status: 500 });
  }
}