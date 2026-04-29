import React, { useState, useEffect } from 'react';
import { 
  Settings, Wrench, Calendar, Plus, ChevronLeft, 
  Trash2, AlertCircle, CheckCircle, Clock, FileText, 
  Factory, Edit, Bell, AlertTriangle
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, onSnapshot, doc, setDoc, deleteDoc } from 'firebase/firestore';

// --- FIREBASE SETUP ---
const firebaseConfig = {
  apiKey: "AIzaSyDpqQCdDqtJ8qVyY7E7DsQLclCouUHD-m4",
  authDomain: "mantenitrack-e2738.firebaseapp.com",
  projectId: "mantenitrack-e2738",
  storageBucket: "mantenitrack-e2738.firebasestorage.app",
  messagingSenderId: "908288316136",
  appId: "1:908288316136:web:9820b8587b32404f0fef5d",
  measurementId: "G-N67NTYYL7K"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// --- UTILIDADES ---
const generateId = () => Math.random().toString(36).substr(2, 9);

const statusColors: Record<string, string> = {
  operativo: 'bg-green-100 text-green-800 border-green-200',
  mantenimiento: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  fuera_servicio: 'bg-red-100 text-red-800 border-red-200',
};

const statusLabels: Record<string, string> = {
  operativo: 'Operativo',
  mantenimiento: 'En Mantenimiento',
  fuera_servicio: 'Fuera de Servicio',
};

// --- COMPONENTES PRINCIPALES ---

export default function App() {
  const [machines, setMachines] = useState<any[]>([]);
  const [records, setRecords] = useState<any[]>([]);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  const [currentView, setCurrentView] = useState('dashboard');
  const [activeMachineId, setActiveMachineId] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<any>(null);

  // --- FIREBASE INIT Y LISTENERS ---
  useEffect(() => {
    signInAnonymously(auth).catch((error) => console.error("Auth error:", error));

    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (!u) setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;

    const unsubMachines = onSnapshot(collection(db, 'machines'), (snapshot) => {
      const m: any[] = [];
      snapshot.forEach(doc => m.push(doc.data()));
      setMachines(m);
    }, (err) => console.error("Machines sync error:", err));

    const unsubRecords = onSnapshot(collection(db, 'records'), (snapshot) => {
      const r: any[] = [];
      snapshot.forEach(doc => r.push(doc.data()));
      setRecords(r);
      setLoading(false);
    }, (err) => console.error("Records sync error:", err));

    return () => {
      unsubMachines();
      unsubRecords();
    };
  }, [user]);

  // --- NAVEGACIÓN ---
  const goDashboard = () => { setCurrentView('dashboard'); setActiveMachineId(null); setEditingItem(null); };
  const goMachineDetail = (id: string) => { setActiveMachineId(id); setCurrentView('machine_detail'); setEditingItem(null); };
  const goMachineForm = (machine: any = null) => { setEditingItem(machine); setCurrentView('form_machine'); };
  const goRecordForm = (machineId: string, record: any = null) => { setActiveMachineId(machineId); setEditingItem(record); setCurrentView('form_record'); };

  // --- CRUD MÁQUINAS ---
  const saveMachine = async (machineData: any) => {
    if (!user) return;
    const idToSave = machineData.id || generateId();
    await setDoc(doc(db, 'machines', idToSave), { ...machineData, id: idToSave });
    goDashboard();
  };

  const deleteMachine = async (id: string) => {
    if (!user) return;
    if (confirm('¿Estás seguro de eliminar esta máquina? Se borrará todo su historial.')) {
      await deleteDoc(doc(db, 'machines', id));
      const recordsToDelete = records.filter(r => r.machineId === id);
      for (const r of recordsToDelete) {
        await deleteDoc(doc(db, 'records', r.id));
      }
      goDashboard();
    }
  };

  // --- CRUD MANTENIMIENTOS ---
  const saveRecord = async (recordData: any) => {
    if (!user || !activeMachineId) return;
    const idToSave = recordData.id || generateId();
    await setDoc(doc(db, 'records', idToSave), { ...recordData, id: idToSave, machineId: activeMachineId });
    goMachineDetail(activeMachineId);
  };

  const deleteRecord = async (id: string) => {
    if (!user) return;
    if (confirm('¿Eliminar este registro de mantenimiento?')) {
      await deleteDoc(doc(db, 'records', id));
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center text-indigo-600">
        <Factory size={48} className="animate-pulse mb-4" />
        <p className="font-medium text-slate-600">Cargando base de datos...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800 pb-12">
      <header className="bg-indigo-600 text-white shadow-md">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2 cursor-pointer" onClick={goDashboard}>
            <Factory size={28} />
            <h1 className="text-xl font-bold tracking-wide">ManteniTrack</h1>
          </div>
          {currentView !== 'dashboard' && (
            <button onClick={goDashboard} className="text-indigo-100 hover:text-white flex items-center gap-1 text-sm font-medium transition-colors">
              <ChevronLeft size={18} /> Volver al Panel
            </button>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {currentView === 'dashboard' && <DashboardView machines={machines} records={records} onViewMachine={goMachineDetail} onAddMachine={() => goMachineForm()} />}
        {currentView === 'machine_detail' && <MachineDetailView machine={machines.find(m => m.id === activeMachineId)} records={records.filter(r => r.machineId === activeMachineId)} onEditMachine={goMachineForm} onDeleteMachine={deleteMachine} onAddRecord={() => goRecordForm(activeMachineId as string)} onEditRecord={(r: any) => goRecordForm(activeMachineId as string, r)} onDeleteRecord={deleteRecord} />}
        {currentView === 'form_machine' && <MachineForm initialData={editingItem} onSave={saveMachine} onCancel={editingItem ? () => goMachineDetail(editingItem.id) : goDashboard} />}
        {currentView === 'form_record' && <RecordForm initialData={editingItem} onSave={saveRecord} onCancel={() => goMachineDetail(activeMachineId as string)} />}
      </main>
    </div>
  );
}

// --- VISTAS ---
function DashboardView({ machines, records, onViewMachine, onAddMachine }: any) {
  const todayStr = new Date().toISOString().split('T')[0];
  const nextWeekDate = new Date();
  nextWeekDate.setDate(nextWeekDate.getDate() + 7);
  const nextWeekStr = nextWeekDate.toISOString().split('T')[0];

  const pendingRecords = records?.filter((r: any) => r.status === 'programado') || [];
  const overdue = pendingRecords.filter((r: any) => r.date < todayStr);
  const upcoming = pendingRecords.filter((r: any) => r.date >= todayStr && r.date <= nextWeekStr);

  return (
    <div className="space-y-6">
      {(overdue.length > 0 || upcoming.length > 0) && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden mb-8">
          <div className="bg-slate-800 text-white p-3 flex items-center gap-2">
            <Bell size={20} className="text-yellow-400" />
            <h3 className="font-bold">Alertas de Mantenimiento</h3>
          </div>
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            {overdue.length > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <div className="flex items-center gap-2 text-red-700 font-bold mb-2">
                  <AlertCircle size={18} /> Atrasados ({overdue.length})
                </div>
                <ul className="space-y-2">
                  {overdue.map((r: any) => {
                    const m = machines.find((mac: any) => mac.id === r.machineId);
                    return (
                      <li key={r.id} className="text-sm text-red-900 bg-white bg-opacity-60 p-2 rounded flex justify-between items-center gap-2">
                        <span className="font-medium cursor-pointer hover:underline truncate" onClick={() => onViewMachine(m?.id)}>{m?.name || 'Eliminada'}</span>
                        <span className="text-red-600 shrink-0 font-medium">{r.date}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            {upcoming.length > 0 && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <div className="flex items-center gap-2 text-yellow-700 font-bold mb-2">
                  <AlertTriangle size={18} /> Próximos 7 días ({upcoming.length})
                </div>
                <ul className="space-y-2">
                  {upcoming.map((r: any) => {
                    const m = machines.find((mac: any) => mac.id === r.machineId);
                    return (
                      <li key={r.id} className="text-sm text-yellow-900 bg-white bg-opacity-60 p-2 rounded flex justify-between items-center gap-2">
                        <span className="font-medium cursor-pointer hover:underline truncate" onClick={() => onViewMachine(m?.id)}>{m?.name || 'Eliminada'}</span>
                        <span className="text-yellow-700 shrink-0 font-medium">{r.date}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Parque de Maquinaria</h2>
        </div>
        <button onClick={onAddMachine} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 font-medium transition-colors shadow-sm">
          <Plus size={20} /> Añadir Máquina
        </button>
      </div>

      {machines.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-xl border border-slate-200 shadow-sm">
          <Settings className="mx-auto text-slate-300 mb-4" size={48} />
          <h3 className="text-lg font-medium text-slate-700 mb-2">No hay máquinas registradas</h3>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {machines.map((machine: any) => (
            <div key={machine.id} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
              <div className="p-5 flex-grow">
                <div className="flex justify-between items-start mb-4">
                  <div className="p-3 bg-indigo-50 rounded-lg text-indigo-600"><Settings size={24} /></div>
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${statusColors[machine.status]}`}>{statusLabels[machine.status]}</span>
                </div>
                <h3 className="text-xl font-bold text-slate-800 mb-1">{machine.name}</h3>
                <p className="text-slate-500 text-sm mb-3">{machine.brand} {machine.model}</p>
                <div className="text-sm text-slate-600 bg-slate-50 p-2 rounded border border-slate-100">
                  <span className="font-medium">S/N:</span> {machine.serial}
                </div>
              </div>
              <div className="bg-slate-50 border-t border-slate-100 p-4">
                <button onClick={() => onViewMachine(machine.id)} className="w-full bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-medium py-2 rounded-lg transition-colors flex justify-center items-center gap-2">
                  <FileText size={18} /> Ver Ficha
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function MachineDetailView({ machine, records, onEditMachine, onDeleteMachine, onAddRecord, onEditRecord, onDeleteRecord }: any) {
  if (!machine) return null;
  const pastRecords = records.filter((r: any) => r.status === 'completado').sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const futureRecords = records.filter((r: any) => r.status === 'programado').sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime());

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-indigo-100 text-indigo-600 rounded-xl"><Settings size={32} /></div>
            <div>
              <h2 className="text-2xl font-bold text-slate-800">{machine.name}</h2>
              <div className="flex items-center gap-3 mt-1">
                <span className={`px-2 py-0.5 rounded text-xs font-semibold border ${statusColors[machine.status]}`}>{statusLabels[machine.status]}</span>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => onEditMachine(machine)} className="px-4 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 flex gap-2"><Edit size={18} /> Editar</button>
            <button onClick={() => onDeleteMachine(machine.id)} className="px-4 py-2 border border-red-200 text-red-600 rounded-lg hover:bg-red-50 flex gap-2"><Trash2 size={18} /> Eliminar</button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-100 pt-6">
          <div><p className="text-sm text-slate-500 mb-1">Marca</p><p className="font-semibold">{machine.brand}</p></div>
          <div><p className="text-sm text-slate-500 mb-1">Modelo</p><p className="font-semibold">{machine.model}</p></div>
          <div><p className="text-sm text-slate-500 mb-1">Nº Serie</p><p className="font-semibold">{machine.serial}</p></div>
        </div>
      </div>

      <div className="flex justify-between items-center mt-8 mb-4">
        <h3 className="text-xl font-bold text-slate-800">Plan de Mantenimiento</h3>
        <button onClick={onAddRecord} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 text-sm font-medium">
          <Calendar size={18} /> Registrar Tarea
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-blue-200 shadow-sm overflow-hidden">
          <div className="bg-blue-50 border-b border-blue-100 p-4 flex items-center gap-2 text-blue-800">
            <Clock size={20} /><h4 className="font-bold">Programados</h4>
          </div>
          <div className="p-4">
            {futureRecords.map((r: any) => <RecordCard key={r.id} record={r} onEdit={() => onEditRecord(r)} onDelete={() => onDeleteRecord(r.id)} />)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-slate-50 border-b border-slate-200 p-4 flex items-center gap-2 text-slate-700">
            <CheckCircle size={20} /><h4 className="font-bold">Historial Completado</h4>
          </div>
          <div className="p-4">
            {pastRecords.map((r: any) => <RecordCard key={r.id} record={r} onEdit={() => onEditRecord(r)} onDelete={() => onDeleteRecord(r.id)} />)}
          </div>
        </div>
      </div>
    </div>
  );
}

function RecordCard({ record, onEdit, onDelete }: any) {
  const isCompleted = record.status === 'completado';
  return (
    <div className={`p-4 mb-4 rounded-lg border ${isCompleted ? 'bg-slate-50' : 'bg-white border-blue-100 shadow-sm'} relative group`}>
      <div className="flex justify-between items-start mb-2">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border border-slate-200 bg-white">{record.type}</span>
          <span className="text-sm font-medium text-slate-700 flex items-center gap-1"><Calendar size={14} />{record.date}</span>
        </div>
        <div className="flex gap-1">
          <button onClick={onEdit} className="p-1 text-slate-400 hover:text-indigo-600"><Edit size={16} /></button>
          <button onClick={onDelete} className="p-1 text-slate-400 hover:text-red-600"><Trash2 size={16} /></button>
        </div>
      </div>
      <p className="text-sm text-slate-800 font-medium mb-3">{record.description}</p>
      <div className="flex items-center gap-2 text-xs text-slate-500"><Wrench size={14} /> Técnico: {record.tech}</div>
    </div>
  );
}

function MachineForm({ initialData, onSave, onCancel }: any) {
  const [formData, setFormData] = useState(initialData || { name: '', brand: '', model: '', serial: '', status: 'operativo' });
  return (
    <div className="max-w-2xl mx-auto bg-white rounded-xl border border-slate-200 p-8">
      <h2 className="text-2xl font-bold mb-6">{initialData ? 'Editar Máquina' : 'Nueva Máquina'}</h2>
      <form onSubmit={(e) => { e.preventDefault(); onSave(formData); }} className="space-y-4">
        <input required type="text" placeholder="Nombre (Ej: Torno CNC)" className="w-full p-2 border rounded" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
        <div className="grid grid-cols-2 gap-4">
          <input required type="text" placeholder="Marca" className="w-full p-2 border rounded" value={formData.brand} onChange={e => setFormData({...formData, brand: e.target.value})} />
          <input required type="text" placeholder="Modelo" className="w-full p-2 border rounded" value={formData.model} onChange={e => setFormData({...formData, model: e.target.value})} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <input required type="text" placeholder="Nº Serie" className="w-full p-2 border rounded" value={formData.serial} onChange={e => setFormData({...formData, serial: e.target.value})} />
          <select className="w-full p-2 border rounded" value={formData.status} onChange={e => setFormData({...formData, status: e.target.value})}>
            <option value="operativo">Operativo</option>
            <option value="mantenimiento">En Mantenimiento</option>
            <option value="fuera_servicio">Fuera de Servicio</option>
          </select>
        </div>
        <div className="flex justify-end gap-3 mt-6">
          <button type="button" onClick={onCancel} className="px-5 py-2 text-slate-700 bg-slate-100 rounded">Cancelar</button>
          <button type="submit" className="px-5 py-2 bg-indigo-600 text-white rounded">Guardar</button>
        </div>
      </form>
    </div>
  );
}

function RecordForm({ initialData, onSave, onCancel }: any) {
  const [formData, setFormData] = useState(initialData || { date: new Date().toISOString().split('T')[0], type: 'preventivo', status: 'programado', description: '', tech: '' });
  return (
    <div className="max-w-2xl mx-auto bg-white rounded-xl border border-slate-200 p-8">
      <h2 className="text-2xl font-bold mb-6">{initialData ? 'Editar Mantenimiento' : 'Registro de Mantenimiento'}</h2>
      <form onSubmit={(e) => { e.preventDefault(); onSave(formData); }} className="space-y-4">
        <div className="grid grid-cols-3 gap-4">
          <input required type="date" className="w-full p-2 border rounded" value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} />
          <select className="w-full p-2 border rounded" value={formData.type} onChange={e => setFormData({...formData, type: e.target.value})}>
            <option value="preventivo">Preventivo</option><option value="correctivo">Correctivo</option>
          </select>
          <select className="w-full p-2 border rounded" value={formData.status} onChange={e => setFormData({...formData, status: e.target.value})}>
            <option value="programado">Programado (Futuro)</option><option value="completado">Completado</option>
          </select>
        </div>
        <input required type="text" placeholder="Técnico a cargo" className="w-full p-2 border rounded" value={formData.tech} onChange={e => setFormData({...formData, tech: e.target.value})} />
        <textarea required rows={4} placeholder="Descripción..." className="w-full p-2 border rounded" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} />
        <div className="flex justify-end gap-3 mt-6">
          <button type="button" onClick={onCancel} className="px-5 py-2 text-slate-700 bg-slate-100 rounded">Cancelar</button>
          <button type="submit" className="px-5 py-2 bg-blue-600 text-white rounded">Guardar</button>
        </div>
      </form>
    </div>
  );
}