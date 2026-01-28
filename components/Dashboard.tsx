
import React, { useMemo, useState, useEffect } from 'react';
import { dbService } from '../services/db';
import { academyLogic } from '../services/logic';
import { 
  Users, 
  Calendar, 
  DollarSign,
  ArrowRight,
  Zap,
  TrendingUp,
  Layers,
  Clock,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Eye,
  EyeOff
} from 'lucide-react';
import { format } from 'date-fns';
import { Student, ClassSession, GroupBatch } from '../types';
import { AttendanceModal } from './AttendanceModal';
import { Logo } from './Logo';

interface DashboardProps {
  onNavigate: (view: any) => void;
  onSelectStudent: (id: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ onNavigate, onSelectStudent }) => {
  const [students, setStudents] = useState<Student[]>([]);
  const [sessions, setSessions] = useState<ClassSession[]>([]);
  const [groups, setGroups] = useState<GroupBatch[]>([]);
  const [selectedSession, setSelectedSession] = useState<ClassSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showRevenue, setShowRevenue] = useState(false);

  const fetchInitialData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [sData, sessData, gData] = await Promise.all([
        dbService.getStudents(),
        dbService.getSessions(),
        dbService.getGroups()
      ]);
      setStudents(sData || []);
      setSessions(sessData || []);
      setGroups(gData || []);
    } catch (err: any) {
      console.error("Failed to load dashboard data:", err);
      setError(err.message || "Could not connect to database. Check permissions.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchInitialData();
  }, []);

  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const stats = useMemo(() => {
    const todaySessions = sessions.filter(s => s.start?.startsWith(todayStr));
    const feeDue = students.filter(s => s.billing?.feeStatus === 'due').length;
    
    const totalMonthlyRevenue = students.reduce((acc, s) => acc + (s.billing?.feeAmount || 0), 0);
    const collectedRevenue = students
      .filter(s => s.billing?.feeStatus === 'paid')
      .reduce((acc, s) => acc + (s.billing?.feeAmount || 0), 0);

    return {
      totalStudents: students.length,
      todaySessions: todaySessions.length,
      feeDue,
      revenue: totalMonthlyRevenue,
      collected: collectedRevenue,
      collectionRate: totalMonthlyRevenue > 0 ? Math.round((collectedRevenue / totalMonthlyRevenue) * 100) : 0
    };
  }, [students, sessions, todayStr]);

  const cards = [
    { 
      label: 'Monthly Revenue', 
      value: showRevenue ? `$${stats.revenue.toLocaleString()}` : '••••••', 
      icon: TrendingUp, 
      color: 'text-emerald-600', 
      bg: 'bg-emerald-50',
      isRevenue: true
    },
    { 
      label: 'Agenda Today', 
      value: stats.todaySessions, 
      icon: Calendar, 
      color: 'text-purple-600', 
      bg: 'bg-purple-50' 
    },
    { 
      label: 'Overdue Payments', 
      value: stats.feeDue, 
      icon: DollarSign, 
      color: 'text-red-600', 
      bg: 'bg-red-50' 
    },
    { 
      label: 'Enrolled Students', 
      value: stats.totalStudents, 
      icon: Users, 
      color: 'text-blue-600', 
      bg: 'bg-blue-50' 
    },
  ];

  const todayAgenda = useMemo(() => {
    const rawAgenda = sessions
      .filter(s => s.start?.startsWith(todayStr))
      .sort((a, b) => (a.start || "").localeCompare(b.start || ""));
      
    // Intellectual Filtering: 
    // If a student is in a Batch, we prioritize the Batch session card 
    // and hide any individual session card for that student at the same time.
    
    const finalAgenda: ClassSession[] = [];
    const busyStudentsAtTime = new Set<string>(); // Format: "studentId_startTime"
    
    // First Pass: Collect all Group Sessions
    const groupSessions = rawAgenda.filter(s => !!s.groupId);
    groupSessions.forEach(gs => {
      finalAgenda.push(gs);
      // Mark all students in this group as "busy" at this time
      const groupData = groups.find(g => g.id === gs.groupId);
      if (groupData) {
        groupData.studentIds.forEach(sid => {
          busyStudentsAtTime.add(`${sid}_${gs.start}`);
        });
      }
    });

    // Second Pass: Add Individual Sessions only if the student isn't already in a group at this time
    const individualSessions = rawAgenda.filter(s => !!s.studentId);
    individualSessions.forEach(is => {
      const busyKey = `${is.studentId}_${is.start}`;
      if (!busyStudentsAtTime.has(busyKey)) {
        finalAgenda.push(is);
        busyStudentsAtTime.add(busyKey); // Prevent other duplicates for same student
      }
    });
    
    return finalAgenda.sort((a, b) => (a.start || "").localeCompare(b.start || ""));
  }, [sessions, todayStr, groups]);

  const handleAttendance = async (studentId: string, present: boolean) => {
    if (!selectedSession) return;
    const result = await academyLogic.processAttendance(selectedSession, studentId, present);
    if (result?.warning) {
      console.log(result.warning);
    }
  };

  const handleFinalize = async () => {
    if (!selectedSession) return;
    await academyLogic.finalizeSession(selectedSession);
    await fetchInitialData();
    setSelectedSession(null);
  };

  if (isLoading) {
    return (
      <div className="h-[60vh] flex flex-col items-center justify-center">
        <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-slate-400 font-black text-[10px] uppercase tracking-[0.2em] animate-pulse">Syncing Academy Engine...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-[60vh] flex flex-col items-center justify-center p-8 text-center">
        <div className="bg-red-100 p-6 rounded-[2rem] mb-6">
          <AlertCircle size={40} className="text-red-600" />
        </div>
        <h3 className="text-2xl font-black text-slate-800 mb-2 tracking-tight">Access Error</h3>
        <p className="text-slate-500 text-sm max-w-md mb-8 font-bold uppercase tracking-tight">
          Verify Security Rules and authentication.
        </p>
        <button 
          onClick={() => window.location.reload()}
          className="bg-slate-900 text-white px-10 py-4 rounded-2xl font-black text-xs uppercase tracking-widest flex items-center gap-2 hover:bg-slate-800 transition-all shadow-xl shadow-slate-900/20"
        >
          <RefreshCw size={18} /> Reconnect Database
        </button>
      </div>
    );
  }

  // Empty State Onboarding
  if (students.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center py-20 px-6 animate-in fade-in slide-in-from-bottom-8 duration-1000">
        <Logo size="xl" variant="dark" className="mb-12" />
        <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight mb-4 text-center">Ready for Operations</h2>
        <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] sm:text-xs mb-10 max-w-sm text-center leading-relaxed">
          The core is active. Start by enrolling your first student to populate the academy control board.
        </p>
        <button 
          onClick={() => onNavigate('students')}
          className="bg-slate-900 text-white px-10 py-4 sm:px-12 sm:py-5 rounded-[1.5rem] sm:rounded-[2rem] font-black text-xs sm:text-sm shadow-2xl shadow-slate-900/20 hover:scale-105 active:scale-95 transition-all flex items-center gap-3 uppercase tracking-widest"
        >
          Begin Enrollment <ArrowRight size={20} />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 lg:space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-20">
      <div className="bg-slate-900 rounded-[2rem] lg:rounded-[3rem] py-8 px-6 lg:py-14 lg:px-12 text-white relative overflow-hidden shadow-2xl shadow-slate-950/20 flex items-center border border-white/5">
        <div className="absolute top-0 right-0 w-[300px] h-[300px] lg:w-[500px] lg:h-[500px] bg-amber-500/10 rounded-full blur-[80px] lg:blur-[120px] translate-x-1/3 -translate-y-1/3"></div>
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8 lg:gap-10 w-full">
          <div>
            <Logo size="md" className="mb-4 lg:mb-6" />
            <div className="flex items-center gap-3">
              <div className="h-2 w-2 rounded-full bg-emerald-500"></div>
              <p className="text-slate-400 font-bold text-[9px] lg:text-[10px] uppercase tracking-[0.2em] lg:tracking-[0.4em]">
                Active Operations • {format(new Date(), 'MMM do')}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button 
              onClick={() => onNavigate('groups')}
              className="flex-1 lg:flex-none bg-white/5 border border-white/10 px-6 py-3 lg:px-8 lg:py-4 rounded-xl lg:rounded-2xl backdrop-blur-md hover:bg-white/10 transition-all font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-2"
            >
              <Layers size={16} className="text-amber-500" /> Batches
            </button>
            <button 
              onClick={() => onNavigate('calendar')}
              className="flex-1 lg:flex-none bg-amber-500 text-slate-900 px-6 py-3 lg:px-8 lg:py-4 rounded-xl lg:rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-xl shadow-amber-500/20 hover:bg-amber-400 transition-all active:scale-95 flex items-center justify-center"
            >
              Agenda
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
        {cards.map((card, i) => (
          <div key={i} className="bg-white p-6 lg:p-8 rounded-[1.5rem] lg:rounded-[2.5rem] shadow-sm border border-slate-100 hover:border-amber-200 transition-all duration-300 group/card relative">
            <div className="flex items-center justify-between mb-6 lg:mb-8">
              <div className={`${card.bg} p-3 lg:p-4 rounded-xl lg:rounded-2xl`}>
                <card.icon className={card.color} size={24} />
              </div>
              {card.isRevenue ? (
                <button 
                  onClick={() => setShowRevenue(!showRevenue)}
                  className="p-2 rounded-lg bg-slate-50 text-slate-400 hover:text-amber-600 hover:bg-amber-50 transition-all border border-transparent hover:border-amber-100"
                >
                  {showRevenue ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              ) : (
                <Zap size={14} className="text-slate-100" />
              )}
            </div>
            <p className="text-slate-400 font-bold text-[9px] lg:text-[10px] uppercase tracking-widest mb-1">{card.label}</p>
            <p className="text-2xl lg:text-3xl font-black text-slate-900 tracking-tighter">
              {card.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
        <div className="lg:col-span-2 bg-white rounded-[2rem] lg:rounded-[3rem] p-6 lg:p-10 border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between mb-8 lg:mb-10">
            <div>
              <h3 className="text-lg lg:text-xl font-black text-slate-900 tracking-tight">Daily Queue</h3>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Classroom Management</p>
            </div>
            <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest bg-slate-50 px-3 py-1.5 rounded-full border border-slate-100">
              {todayAgenda.length} Active Slots
            </span>
          </div>

          <div className="space-y-3 lg:space-y-4">
            {todayAgenda.map((session) => (
              <div 
                key={session.id} 
                className={`p-4 lg:p-6 rounded-[1.5rem] lg:rounded-[2rem] border transition-all duration-300 flex items-center justify-between group ${
                  session.status === 'completed' 
                    ? 'bg-slate-50 border-slate-100 opacity-60' 
                    : 'bg-white border-slate-100 hover:border-amber-200 hover:shadow-xl hover:shadow-slate-200/50'
                }`}
              >
                <div className="flex items-center gap-4 lg:gap-6">
                  <div className={`w-10 h-10 lg:w-14 lg:h-14 rounded-xl lg:rounded-2xl flex items-center justify-center font-black ${
                    session.status === 'completed' ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-900 text-white shadow-lg'
                  }`}>
                    <Clock size={20} className="lg:hidden" />
                    <Clock size={24} className="hidden lg:block" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 mb-1">
                      <h4 className="font-black text-slate-900 text-sm lg:text-lg tracking-tight truncate max-w-[120px] sm:max-w-none">
                        {session.groupId ? session.groupName : session.studentName}
                      </h4>
                      {session.groupId ? (
                        <span className="text-[8px] font-black uppercase tracking-widest bg-amber-50 text-amber-600 px-2 py-0.5 rounded-md border border-amber-100 inline-block w-fit">
                          Batch
                        </span>
                      ) : (
                        <span className="text-[8px] font-black uppercase tracking-widest bg-blue-50 text-blue-600 px-2 py-0.5 rounded-md border border-blue-100 inline-block w-fit">
                          Private
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                      <Clock size={10} /> {format(new Date(session.start), 'HH:mm')}
                    </p>
                  </div>
                </div>
                
                {session.status === 'upcoming' ? (
                  <button 
                    onClick={() => setSelectedSession(session)}
                    className="flex items-center gap-2 text-[9px] font-black uppercase tracking-widest bg-slate-900 text-white px-5 py-3 lg:px-8 lg:py-4 rounded-xl lg:rounded-2xl transition-all shadow-xl shadow-slate-900/10 hover:bg-slate-800 active:scale-95"
                  >
                    Go
                  </button>
                ) : (
                  <CheckCircle2 size={20} className="text-emerald-500" />
                )}
              </div>
            ))}
            {todayAgenda.length === 0 && (
              <div className="py-16 text-center border-2 border-dashed border-slate-100 rounded-[2rem] bg-slate-50/30">
                <p className="text-slate-400 font-black uppercase tracking-widest text-[10px]">Queue Empty</p>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-[2rem] lg:rounded-[3rem] p-6 lg:p-10 border border-slate-100 shadow-sm overflow-hidden flex flex-col">
          <h3 className="text-lg lg:text-xl font-black text-slate-900 tracking-tight mb-8 lg:mb-10">Admin Actions</h3>
          <div className="space-y-3 flex-1">
            <QuickAction 
              icon={Users} 
              title="Enroll Member" 
              onClick={() => onNavigate('students')} 
            />
            <QuickAction 
              icon={Layers} 
              title="Form Batch" 
              onClick={() => onNavigate('groups')} 
            />
            <QuickAction 
              icon={Zap} 
              title="Syllabus Master" 
              onClick={() => onNavigate('curriculum')} 
            />
          </div>
          <div className="mt-8 pt-8 border-t border-slate-100">
            <div className="flex items-center gap-4 p-5 bg-slate-900 rounded-2xl border border-white/5 shadow-2xl">
              <div className="bg-amber-500 p-2 rounded-xl text-white">
                <Zap size={20} />
              </div>
              <div>
                <p className="text-[10px] font-black text-white uppercase tracking-widest leading-none mb-1">Status</p>
                <p className="text-[9px] font-bold text-slate-500 uppercase">Operational</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {selectedSession && (
        <AttendanceModal 
          session={selectedSession} 
          onClose={() => setSelectedSession(null)}
          onMarkAttendance={handleAttendance}
          onFinalize={handleFinalize}
        />
      )}
    </div>
  );
};

const QuickAction: React.FC<{ icon: any, title: string, onClick: () => void }> = ({ icon: Icon, title, onClick }) => (
  <button 
    onClick={onClick}
    className="w-full flex items-center justify-between p-5 rounded-2xl border border-slate-50 hover:border-slate-900 hover:bg-slate-900 hover:text-white transition-all duration-300 group"
  >
    <div className="flex items-center gap-4">
      <div className="p-2.5 bg-slate-50 rounded-xl group-hover:bg-white/10 text-slate-400 group-hover:text-amber-500 transition-colors">
        <Icon size={18} />
      </div>
      <p className="font-black text-xs tracking-tight uppercase leading-none">{title}</p>
    </div>
    <ArrowRight size={16} className="text-slate-200 group-hover:translate-x-1 transition-all" />
  </button>
);
