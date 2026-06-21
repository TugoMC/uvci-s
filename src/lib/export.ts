import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

interface ExportData {
  teachers?: any[];
  courses?: any[];
  activities?: any[];
  resources?: any[];
}

// Helper function to format role abbreviations
const formatRole = (role: string): string => {
  switch (role) {
    case 'admin': return 'AD';
    case 'secretary': return 'SE';
    case 'teacher': return 'EN';
    default: return role.toUpperCase();
  }
};

// Helper function to translate status to French
const translateStatus = (status: string): string => {
  switch (status) {
    case 'pending': return 'En attente';
    case 'validated': return 'Validé';
    case 'rejected': return 'Rejeté';
    default: return status;
  }
};

// Helper function to translate teacher status to French
const translateTeacherStatus = (status: string): string => {
  switch (status) {
    case 'permanent': return 'Permanent';
    case 'vacataire': return 'Vacataire';
    default: return status;
  }
};

const translateTeacherGrade = (grade: string): string => {
  switch (grade) {
    case 'assistant': return 'Assistant';
    case 'maitre_assistant': return 'Maître-Assistant';
    case 'professeur': return 'Professeur';
    default: return grade;
  }
};

// Helper function to translate complexity to French
const translateComplexity = (complexity: string): string => {
  switch (complexity) {
    case 'low': return 'Faible';
    case 'medium': return 'Moyen';
    case 'high': return 'Élevé';
    default: return complexity;
  }
};

// Helper function to format date for Côte d'Ivoire (GMT+0)
const formatDateForCI = (dateString: string): string => {
  const date = new Date(dateString);
  // Convert to GMT+0 (Côte d'Ivoire timezone)
  const ciDate = new Date(date.toLocaleString("en-US", {timeZone: "GMT"}));
  return ciDate.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit', 
    year: 'numeric'
  });
};

// Helper function to format datetime for Côte d'Ivoire (GMT+0)
const formatDateTimeForCI = (dateString: string): string => {
  const date = new Date(dateString);
  // Convert to GMT+0 (Côte d'Ivoire timezone)
  const ciDate = new Date(date.toLocaleString("en-US", {timeZone: "GMT"}));
  return ciDate.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
};

// Helper function to format numbers with dots as thousand separators (Côte d'Ivoire format)
const formatNumberWithDots = (num: number): string => {
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
};

// Export Teachers to PDF
export const exportTeachersToPDF = (teachers: any[]) => {
  const doc = new jsPDF();
  
  // Add title with current date/time in Côte d'Ivoire
  doc.setFontSize(16);
  doc.text('Liste des Enseignants', 14, 15);
  doc.setFontSize(10);
  doc.text(`Généré le: ${formatDateTimeForCI(new Date().toISOString())}`, 14, 22);
  
  // Prepare table data
  const tableData = teachers.map(teacher => [
    teacher.id,
    teacher.firstName,
    teacher.lastName,
    translateTeacherGrade(teacher.grade),
    teacher.department || '',
    teacher.email,
    teacher.phone || '',
    translateTeacherStatus(teacher.status),
    `${formatNumberWithDots(teacher.hourlyRate)} FCFA`,
    teacher.created_at ? formatDateForCI(teacher.created_at) : 'N/A'
  ]);
  
  // Add table using autoTable
  autoTable(doc, {
    head: [['ID', 'Prénom', 'Nom', 'Grade', 'Département', 'Email', 'Téléphone', 'Statut', 'Taux Horaire', 'Date Création']],
    body: tableData,
    startY: 30,
    theme: 'grid',
    styles: { fontSize: 8 },
    headStyles: { fillColor: [41, 128, 185] }
  });
  
  // Save the PDF
  doc.save('enseignants.pdf');
};

// Export Teachers to Excel
export const exportTeachersToExcel = (teachers: any[]) => {
  const ws = XLSX.utils.json_to_sheet(teachers.map(teacher => ({
    ID: teacher.id,
    Prénom: teacher.firstName,
    Nom: teacher.lastName,
    Grade: translateTeacherGrade(teacher.grade),
    Département: teacher.department || '',
    Email: teacher.email,
    Téléphone: teacher.phone || '',
    Statut: translateTeacherStatus(teacher.status),
    'Taux Horaire': formatNumberWithDots(teacher.hourlyRate) + ' FCFA',
    'Date Création': teacher.created_at ? formatDateForCI(teacher.created_at) : 'N/A'
  })));
  
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Enseignants');
  XLSX.writeFile(wb, 'enseignants.xlsx');
};

// Export Courses to PDF
export const exportCoursesToPDF = (courses: any[]) => {
  const doc = new jsPDF();
  
  // Add title with current date/time in Côte d'Ivoire
  doc.setFontSize(16);
  doc.text('Liste des Cours', 14, 15);
  doc.setFontSize(10);
  doc.text(`Généré le: ${formatDateTimeForCI(new Date().toISOString())}`, 14, 22);
  
  const tableData = courses.map(course => [
    course.id,
    course.title,
    course.department,
    course.level,
    course.semester,
    `${formatNumberWithDots(course.plannedHours)}h`,
    course.credits,
    course.created_at ? formatDateForCI(course.created_at) : 'N/A'
  ]);
  
  autoTable(doc, {
    head: [['ID', 'Titre', 'Département', 'Niveau', 'Semestre', 'Heures Prévues', 'Crédits', 'Date Création']],
    body: tableData,
    startY: 30,
    theme: 'grid',
    styles: { fontSize: 8 },
    headStyles: { fillColor: [41, 128, 185] }
  });
  
  doc.save('cours.pdf');
};

// Export Courses to Excel
export const exportCoursesToExcel = (courses: any[]) => {
  const ws = XLSX.utils.json_to_sheet(courses.map(course => ({
    ID: course.id,
    Titre: course.title,
    Département: course.department,
    Niveau: course.level,
    Semestre: course.semester,
    'Heures Prévues': formatNumberWithDots(course.plannedHours),
    Crédits: course.credits,
    'Date Création': course.created_at ? formatDateForCI(course.created_at) : 'N/A'
  })));
  
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Cours');
  XLSX.writeFile(wb, 'cours.xlsx');
};

// Export Activities to PDF
export const exportActivitiesToPDF = (activities: any[]) => {
  const doc = new jsPDF();
  
  // Add title with current date/time in Côte d'Ivoire
  doc.setFontSize(16);
  doc.text('Liste des Activités', 14, 15);
  doc.setFontSize(10);
  doc.text(`Généré le: ${formatDateTimeForCI(new Date().toISOString())}`, 14, 22);
  
  const tableData = activities.map(activity => [
    activity.id,
    activity.teacherId,
    activity.resourceId,
    activity.courseId,
    activity.type,
    translateComplexity(activity.complexity),
    `${formatNumberWithDots(activity.hours)}h`,
    translateStatus(activity.status),
    formatDateForCI(activity.date),
    activity.createdAt ? formatDateForCI(activity.createdAt) : 'N/A'
  ]);
  
  autoTable(doc, {
    head: [['ID', 'Enseignant', 'Ressource', 'Cours', 'Type', 'Complexité', 'Heures', 'Statut', 'Date Activité', 'Date Création']],
    body: tableData,
    startY: 30,
    theme: 'grid',
    styles: { fontSize: 8 },
    headStyles: { fillColor: [41, 128, 185] }
  });
  
  doc.save('activites.pdf');
};

// Export Activities to Excel
export const exportActivitiesToExcel = (activities: any[]) => {
  const ws = XLSX.utils.json_to_sheet(activities.map(activity => ({
    ID: activity.id,
    Enseignant: activity.teacherId,
    Ressource: activity.resourceId,
    Cours: activity.courseId,
    Type: activity.type,
    Complexité: translateComplexity(activity.complexity),
    Heures: formatNumberWithDots(activity.hours),
    Statut: translateStatus(activity.status),
    'Date Activité': formatDateForCI(activity.date),
    'Date Création': activity.createdAt ? formatDateForCI(activity.createdAt) : 'N/A'
  })));
  
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Activités');
  XLSX.writeFile(wb, 'activites.xlsx');
};

// Export Resources to PDF
export const exportResourcesToPDF = (resources: any[]) => {
  const doc = new jsPDF();
  
  // Add title with current date/time in Côte d'Ivoire
  doc.setFontSize(16);
  doc.text('Liste des Ressources', 14, 15);
  doc.setFontSize(10);
  doc.text(`Généré le: ${formatDateTimeForCI(new Date().toISOString())}`, 14, 22);
  
  const tableData = resources.map(resource => [
    resource.id,
    resource.title,
    resource.courseId,
    resource.type,
    translateComplexity(resource.complexity),
    resource.created_at ? formatDateForCI(resource.created_at) : 'N/A'
  ]);
  
  autoTable(doc, {
    head: [['ID', 'Titre', 'Cours', 'Type', 'Complexité', 'Date Création']],
    body: tableData,
    startY: 30,
    theme: 'grid',
    styles: { fontSize: 8 },
    headStyles: { fillColor: [41, 128, 185] }
  });
  
  doc.save('ressources.pdf');
};

// Export Resources to Excel
export const exportResourcesToExcel = (resources: any[]) => {
  const ws = XLSX.utils.json_to_sheet(resources.map(resource => ({
    ID: resource.id,
    Titre: resource.title,
    Cours: resource.courseId,
    Type: resource.type,
    Complexité: translateComplexity(resource.complexity),
    'Date Création': resource.created_at ? formatDateForCI(resource.created_at) : 'N/A'
  })));
  
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Ressources');
  XLSX.writeFile(wb, 'ressources.xlsx');
};

// Export Teacher Report to PDF
export const exportTeacherReportToPDF = (teacherDetails: any, allTeachersDetails: any[], totalAllAmounts: number) => {
  const doc = new jsPDF();
  
  // Add title with current date/time in Côte d'Ivoire
  doc.setFontSize(18);
  doc.text('Fiche Individuelle - Rapport Enseignant', 14, 15);
  doc.setFontSize(10);
  doc.text(`Généré le: ${formatDateTimeForCI(new Date().toISOString())}`, 14, 22);
  
  let yPos = 35;
  
  // Teacher Information
  if (teacherDetails) {
    doc.setFontSize(14);
    doc.text('Informations Enseignant', 14, yPos);
    yPos += 10;
    
    doc.setFontSize(10);
      const teacherInfo = [
      ['Nom', `${teacherDetails.teacher.firstName} ${teacherDetails.teacher.lastName}`],
      ['Grade', translateTeacherGrade(teacherDetails.teacher.grade)],
      ['Département', teacherDetails.teacher.department || 'N/A'],
      ['Email', teacherDetails.teacher.email],
      ['Téléphone', teacherDetails.teacher.phone || 'N/A'],
      ['Statut', translateTeacherStatus(teacherDetails.teacher.status)],
      ['Taux Horaire', `${formatNumberWithDots(teacherDetails.teacher.hourlyRate)} FCFA/h`]
    ];
    
    autoTable(doc, {
      head: [['Champ', 'Valeur']],
      body: teacherInfo,
      startY: yPos,
      theme: 'grid',
      styles: { fontSize: 9 },
      headStyles: { fillColor: [41, 128, 185] }
    });
    
    yPos = (doc as any).lastAutoTable.finalY + 15;
    
    // Courses
    doc.setFontSize(14);
    doc.text('Cours Assignés', 14, yPos);
    yPos += 10;
    
    if (teacherDetails.courses.length > 0) {
      const coursesData = teacherDetails.courses.map(course => [
        course.title,
        course.department,
        course.level,
        course.semester,
        `${formatNumberWithDots(course.plannedHours)}h`,
        course.credits
      ]);
      
      autoTable(doc, {
        head: [['Titre', 'Département', 'Niveau', 'Semestre', 'Heures Prévues', 'Crédits']],
        body: coursesData,
        startY: yPos,
        theme: 'grid',
        styles: { fontSize: 8 },
        headStyles: { fillColor: [41, 128, 185] }
      });
      
      yPos = (doc as any).lastAutoTable.finalY + 15;
    } else {
      doc.setFontSize(10);
      doc.text('Aucun cours assigné', 14, yPos);
      yPos += 10;
    }
    
    // Activities
    doc.setFontSize(14);
    doc.text('Activités et Heures', 14, yPos);
    yPos += 10;
    
    if (teacherDetails.activities.length > 0) {
      const activitiesData = teacherDetails.activities.map(activity => {
        const course = teacherDetails.courses.find((c: any) => c.id === activity.courseId);
        const resource = teacherDetails.resources.find((r: any) => r.id === activity.resourceId);
        return [
          resource?.title || 'N/A',
          course?.title || 'N/A',
          activity.type,
          translateComplexity(activity.complexity),
          `${formatNumberWithDots(activity.hours)}h`,
          formatDateForCI(activity.date)
        ];
      });
      
      autoTable(doc, {
        head: [['Ressource', 'Cours', 'Type', 'Complexité', 'Heures', 'Date']],
        body: activitiesData,
        startY: yPos,
        theme: 'grid',
        styles: { fontSize: 8 },
        headStyles: { fillColor: [41, 128, 185] }
      });
      
      yPos = (doc as any).lastAutoTable.finalY + 15;
    } else {
      doc.setFontSize(10);
      doc.text('Aucune activité validée', 14, yPos);
      yPos += 10;
    }
    
    // Payment Status
    doc.setFontSize(14);
    doc.text('État de Paiement', 14, yPos);
    yPos += 10;
    
    const paymentData = [
      ['Grade', translateTeacherGrade(teacherDetails.teacher.grade)],
      ['Statut', translateTeacherStatus(teacherDetails.teacher.status)],
      ['Montant de base', '0 FCFA'],
      ['Volume horaire total', `${formatNumberWithDots(teacherDetails.totalHours)}h`],
      ['Taux horaire', `${formatNumberWithDots(teacherDetails.teacher.hourlyRate)} FCFA/h`],
      ['Montant brut', `${formatNumberWithDots(teacherDetails.grossAmount)} FCFA`]
    ];
    
    autoTable(doc, {
      head: [['Champ', 'Valeur']],
      body: paymentData,
      startY: yPos,
      theme: 'grid',
      styles: { fontSize: 9 },
      headStyles: { fillColor: [41, 128, 185] }
    });
    
    yPos = (doc as any).lastAutoTable.finalY + 15;
  }
  
  // Total All Teachers
  doc.addPage();
  doc.setFontSize(18);
  doc.text('Total des Montants - Tous les Enseignants', 14, 15);
  doc.setFontSize(10);
  doc.text(`Généré le: ${formatDateTimeForCI(new Date().toISOString())}`, 14, 22);
  
  yPos = 35;
  
  const allTeachersData = allTeachersDetails.map(detail => [
    `${detail.teacher.firstName} ${detail.teacher.lastName}`,
    translateTeacherGrade(detail.teacher.grade),
    detail.teacher.department || '',
    translateTeacherStatus(detail.teacher.status),
    `${formatNumberWithDots(detail.totalHours)}h`,
    `${formatNumberWithDots(detail.teacher.hourlyRate)} FCFA/h`,
    `${formatNumberWithDots(detail.grossAmount)} FCFA`
  ]);
  
  autoTable(doc, {
    head: [['Enseignant', 'Grade', 'Département', 'Statut', 'Volume Horaire', 'Taux Horaire', 'Montant Brut']],
    body: allTeachersData,
    startY: yPos,
    theme: 'grid',
    styles: { fontSize: 8 },
    headStyles: { fillColor: [41, 128, 185] }
  });
  
  yPos = (doc as any).lastAutoTable.finalY + 15;
  
  doc.setFontSize(14);
  doc.text(`Total Général: ${formatNumberWithDots(totalAllAmounts)} FCFA`, 14, yPos);
  
  // Save the PDF
  doc.save('rapport_enseignant.pdf');
};

// Export Teacher Report to Excel
export const exportTeacherReportToExcel = (teacherDetails: any, allTeachersDetails: any[], totalAllAmounts: number) => {
  const wb = XLSX.utils.book_new();
  
  // Teacher Information Sheet
  if (teacherDetails) {
    const teacherInfoData = [
      ['Champ', 'Valeur'],
      ['Nom', `${teacherDetails.teacher.firstName} ${teacherDetails.teacher.lastName}`],
      ['Grade', translateTeacherGrade(teacherDetails.teacher.grade)],
      ['Département', teacherDetails.teacher.department || 'N/A'],
      ['Email', teacherDetails.teacher.email],
      ['Téléphone', teacherDetails.teacher.phone || 'N/A'],
      ['Statut', translateTeacherStatus(teacherDetails.teacher.status)],
      ['Taux Horaire', formatNumberWithDots(teacherDetails.teacher.hourlyRate) + ' FCFA/h']
    ];
    
    const teacherInfoWs = XLSX.utils.aoa_to_sheet(teacherInfoData);
    XLSX.utils.book_append_sheet(wb, teacherInfoWs, 'Informations');
    
    // Courses Sheet
    if (teacherDetails.courses.length > 0) {
      const coursesData = teacherDetails.courses.map(course => ({
        Titre: course.title,
        Département: course.department,
        Niveau: course.level,
        Semestre: course.semester,
        'Heures Prévues': formatNumberWithDots(course.plannedHours),
        Crédits: course.credits
      }));
      
      const coursesWs = XLSX.utils.json_to_sheet(coursesData);
      XLSX.utils.book_append_sheet(wb, coursesWs, 'Cours');
    }
    
    // Activities Sheet
    if (teacherDetails.activities.length > 0) {
      const activitiesData = teacherDetails.activities.map(activity => {
        const course = teacherDetails.courses.find((c: any) => c.id === activity.courseId);
        const resource = teacherDetails.resources.find((r: any) => r.id === activity.resourceId);
        return {
          Ressource: resource?.title || 'N/A',
          Cours: course?.title || 'N/A',
          Type: activity.type,
          Complexité: translateComplexity(activity.complexity),
          Heures: formatNumberWithDots(activity.hours),
          Date: formatDateForCI(activity.date)
        };
      });
      
      const activitiesWs = XLSX.utils.json_to_sheet(activitiesData);
      XLSX.utils.book_append_sheet(wb, activitiesWs, 'Activités');
    }
    
    // Payment Status Sheet
    const paymentData = [
      ['Champ', 'Valeur'],
      ['Grade', translateTeacherGrade(teacherDetails.teacher.grade)],
      ['Département', teacherDetails.teacher.department || 'N/A'],
      ['Statut', translateTeacherStatus(teacherDetails.teacher.status)],
      ['Montant de base', '0 FCFA'],
      ['Volume horaire total', formatNumberWithDots(teacherDetails.totalHours) + 'h'],
      ['Taux horaire', formatNumberWithDots(teacherDetails.teacher.hourlyRate) + ' FCFA/h'],
      ['Montant brut', formatNumberWithDots(teacherDetails.grossAmount) + ' FCFA']
    ];
    
    const paymentWs = XLSX.utils.aoa_to_sheet(paymentData);
    XLSX.utils.book_append_sheet(wb, paymentWs, 'État Paiement');
  }
  
  // All Teachers Summary Sheet
  const allTeachersData = allTeachersDetails.map(detail => ({
    Enseignant: `${detail.teacher.firstName} ${detail.teacher.lastName}`,
    Grade: translateTeacherGrade(detail.teacher.grade),
    Département: detail.teacher.department || '',
    Statut: translateTeacherStatus(detail.teacher.status),
    'Volume Horaire': formatNumberWithDots(detail.totalHours) + 'h',
    'Taux Horaire': formatNumberWithDots(detail.teacher.hourlyRate) + ' FCFA/h',
    'Montant Brut': formatNumberWithDots(detail.grossAmount) + ' FCFA'
  }));
  
  const allTeachersWs = XLSX.utils.json_to_sheet(allTeachersData);
  XLSX.utils.book_append_sheet(wb, allTeachersWs, 'Résumé Tous');
  
  // Feuille totale
  const totalData = [
    ['Description', 'Montant'],
    ['Total Général', formatNumberWithDots(totalAllAmounts) + ' FCFA'],
    ['Nombre d\'enseignants', allTeachersDetails.length]
  ];
  
  const totalWs = XLSX.utils.aoa_to_sheet(totalData);
  XLSX.utils.book_append_sheet(wb, totalWs, 'Total');
  
  XLSX.writeFile(wb, 'rapport_enseignant.xlsx');
};
