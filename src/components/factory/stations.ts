import type { StationSpec } from './scene';
export const stations: StationSpec[] = [
  { id: 'cell-troubleshooting', kind: 'molding', label: 'Molding Cell', sub: '01 · Fault-finding', x: -24, z: -12 },
  { id: 'vision-upgrade', kind: 'vision', label: 'Vision Cell', sub: '02 · Inspection upgrade', x: -9, z: -23 },
  { id: 'backup-manager', kind: 'rack', label: 'Backup Server', sub: '03 · Backup Manager', x: 9, z: -23 },
  { id: 'screw-assembly', kind: 'screw', label: 'Screw Station', sub: '04 · PLC integration', x: 24, z: -12 },
  { id: 'fixture-plc-hmi-integration', kind: 'fixture', label: 'Fixture Line', sub: '05 · PLC & HMI', x: 28, z: 10 },
  { id: 'experience', kind: 'experience', label: 'Experience', sub: 'Since 2020', x: -28, z: 10 },
  { id: 'skills', kind: 'skills', label: 'Toolkit', sub: 'Skills', x: -12, z: 31 },
  { id: 'contact', kind: 'contact', label: 'Contact', sub: 'Let’s talk', x: 12, z: 31 },
];
