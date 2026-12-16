import portfolio from '@/lib/portfolio.json';
import type { StationSpec } from './scene';

// Project numbers follow the order of the projects on the page.
const no = (id: string) => String(portfolio.projects.findIndex(p => p.id === id) + 1).padStart(2, '0');
const S = 0; // stations face the camera (south) so screens and labels read the right way

export const stations: StationSpec[] = [
  { id: 'shiftsense', kind: 'shiftsense', label: 'ShiftSense', sub: `${no('shiftsense')} · Local-AI handover`, x: -18, z: -24, facing: S },
  { id: 'shiftsense-3d-plant', kind: 'twin', label: 'Plant Simulation', sub: `${no('shiftsense-3d-plant')} · 3D agents`, x: 0, z: -24, facing: S },
  { id: 'cell-troubleshooting', kind: 'molding', label: 'Molding Cell', sub: `${no('cell-troubleshooting')} · Fault-finding`, x: -26, z: 27, facing: S },
  { id: 'vision-upgrade', kind: 'vision', label: 'Vision Cell', sub: `${no('vision-upgrade')} · Inspection upgrade`, x: 0, z: 27, facing: S },
  { id: 'backup-manager', kind: 'rack', label: 'Control Room', sub: `${no('backup-manager')} · Backup Manager`, x: -36, z: 0, facing: S },
  { id: 'screw-assembly', kind: 'screw', label: 'Screw Station', sub: `${no('screw-assembly')} · PLC integration`, x: 36, z: 0, facing: S },
  { id: 'fixture-plc-hmi-integration', kind: 'fixture', label: 'Fixture Line', sub: `${no('fixture-plc-hmi-integration')} · PLC & HMI`, x: 26, z: 27, facing: S },
  { id: 'experience', kind: 'experience', label: 'Career Path', sub: '2020 → today', x: -38, z: -24, facing: S },
  { id: 'skills', kind: 'skills', label: 'Toolkit', sub: 'Skills', x: 18, z: -24, facing: S },
  { id: 'contact', kind: 'contact', label: 'Contact', sub: 'Let’s talk', x: 37, z: -24, facing: S },
];
