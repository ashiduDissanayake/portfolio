export const tracks = ['Embedded', 'Software', 'Research'] as const;
export type Track = typeof tracks[number];
export type Project = {
  slug: string;
  title: string;
  track: Track;
  type: string;
  note: string;
  summary: string;
  tools: string[];
};
export type Detail = Project & {
  question: string;
  contribution: { title: string; text: string }[];
  evidence: { label: string; url: string }[];
};

export const projects: Project[] = [
  { slug: 'hydrapath', title: 'HydraPath', track: 'Research', type: 'Final-year project', note: 'Flood resilience',
    summary: 'A roadside sensing system for a question that a flood map alone can’t answer: is this road passable?', tools: ['STM32', 'Water level', 'Rainfall', 'UAV imagery'] },
  { slug: 'shadow', title: 'Shadow', track: 'Embedded', type: 'Wearable prototype', note: 'Embedded machine learning',
    summary: 'A wearable stress-monitoring prototype that runs inference on an ESP32-S3 and shares events with a native macOS app.', tools: ['ESP32-S3', 'C', 'TinyML', 'SwiftUI', 'BLE'] },
  { slug: 'schemadiff', title: 'SchemaDiff', track: 'Software', type: 'Developer tool', note: 'Database tooling',
    summary: 'A Java tool that surfaces structural differences between schemas before a database migration.', tools: ['Java', 'JDBC', 'SQL'] },
  { slug: 'resumerover', title: 'ResumeRover', track: 'Software', type: 'Team project', note: 'Applied AI',
    summary: 'Résumé parsing, candidate evaluation, and service integration for a recruitment platform.', tools: ['Python', 'FastAPI', 'Docker'] },
  { slug: 'ascon', title: 'ASCON', track: 'Embedded', type: 'Hardware implementation', note: 'FPGA verification',
    summary: 'A Verilog implementation of Ascon-AEAD128 checked against official NIST vectors.', tools: ['Verilog', 'Python', 'NIST vectors'] },
  { slug: 'telq', title: 'TelQ', track: 'Software', type: 'Internal industry project', note: 'Telecom tooling',
    summary: 'An internal SLT-Mobitel assistant for equipment lookup, radio access network performance, and alarm investigation.', tools: [] }
];
