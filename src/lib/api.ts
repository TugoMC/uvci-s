const API_URL = "" // Relative since the same server serves both

async function request(path: string, options: RequestInit = {}) {
  const token = localStorage.getItem('token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token && { 'Authorization': `Bearer ${token}` }),
    ...options.headers,
  };

  const response = await fetch(`${API_URL}/api${path}`, { ...options, headers });
  
  // Only intercept 401 for non-auth routes — 401 means token invalid/expired
  const isAuthRoute = path.includes('/auth/login') || path.includes('/auth/signup') || path.includes('/auth/me');

  if (response.status === 401 && !isAuthRoute) {
    localStorage.removeItem('token');
    // Redirect to login page
    window.location.href = '/';
    throw new Error('Session expirée, veuillez vous reconnecter');
  }

  // 403 = access denied (role insufficient), don't logout — just throw
  if (response.status === 403 && !isAuthRoute) {
    const errorData = response.headers.get('content-type')?.includes('application/json') 
      ? await response.json() 
      : { message: 'Accès refusé' };
    throw new Error(errorData.message || 'Accès refusé');
  }

  const contentType = response.headers.get("content-type");
  const isJson = contentType && contentType.includes("application/json");

  if (!response.ok) {
    let message = 'Une erreur est survenue';
    if (isJson) {
      const errorData = await response.json();
      message = errorData.message || errorData.error || message;
    } else {
      const text = await response.text();
      console.error('Non-JSON error response:', text.substring(0, 200));
    }
    throw new Error(message);
  }

  if (isJson) {
    return response.json();
  }
  
  // If not JSON but OK, just return text or null
  return response.text();
}

export const api = {
  auth: {
    login: (credentials: any) => request('/auth/login', { method: 'POST', body: JSON.stringify(credentials) }),
    signup: (data: any) => request('/auth/signup', { method: 'POST', body: JSON.stringify(data) }),
    me: () => request('/auth/me'),
  },
  users: {
    getAll: () => request('/users'),
    create: (data: any) => request('/users', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: any) => request(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (id: string) => request(`/users/${id}`, { method: 'DELETE' }),
  },
  teachers: {
    getAll: () => request('/teachers'),
    create: (data: any) => request('/teachers', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: any) => request(`/teachers/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (id: string) => request(`/teachers/${id}`, { method: 'DELETE' }),
  },
  departments: {
    getAll: () => request('/departments'),
    create: (data: any) => request('/departments', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: any) => request(`/departments/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (id: string) => request(`/departments/${id}`, { method: 'DELETE' }),
  },
  courses: {
    getAll: () => request('/courses'),
    create: (data: any) => request('/courses', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: any) => request(`/courses/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (id: string) => request(`/courses/${id}`, { method: 'DELETE' }),
  },
  activities: {
    getAll: () => request('/activities'),
    getHistory: (id: string) => request(`/activities/${id}/history`),
    create: (data: any) => request('/activities', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: any) => request(`/activities/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    updateStatus: (id: string, status: string, reason?: string) => request(`/activities/${id}`, { method: 'PATCH', body: JSON.stringify({ status, rejectionReason: reason }) }),
    delete: (id: string) => request(`/activities/${id}`, { method: 'DELETE' }),
  },
  notifications: {
    getAll: () => request('/notifications'),
    markAsRead: (id: string) => request(`/notifications/${id}/read`, { method: 'PATCH' }),
    markAllAsRead: () => request('/notifications/read-all', { method: 'PATCH' }),
  },
  resources: {
    getAll: () => request('/resources'),
    create: (data: any) => request('/resources', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: any) => request(`/resources/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (id: string) => request(`/resources/${id}`, { method: 'DELETE' }),
  },
  sequences: {
    getAll: () => request('/sequences'),
    create: (data: any) => request('/sequences', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: any) => request(`/sequences/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (id: string) => request(`/sequences/${id}`, { method: 'DELETE' }),
  },
  academicYears: {
    getAll: () => request('/academic-years'),
    create: (data: any) => request('/academic-years', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: any) => request(`/academic-years/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (id: string) => request(`/academic-years/${id}`, { method: 'DELETE' }),
  },
  statistics: {
    getHoursByDepartment: () => request('/statistics/hours-by-department'),
    getDashboard: () => request('/statistics/dashboard'),
  },
};
