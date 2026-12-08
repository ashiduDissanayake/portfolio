import { projects, type Detail } from '../src/catalogue.ts';

const notes: Record<string, Omit<Detail, keyof typeof projects[number]>> = {
  hydrapath: {
    question: 'What does a response team need to know before sending someone down a flooded road?',
    contribution: [
      { title: 'Measure at the roadside', text: 'My work focuses on STM32-based water-level and rainfall nodes. The depth measurement is referenced to the road surface so readings have a clear operational meaning.' },
      { title: 'Combine evidence', text: 'Our team is investigating how forecasts, ground sensors and UAV observations can support route assessment. The work is a final-year research system under evaluation.' },
      { title: 'Study the failure that matters', text: 'Our FloodNet comparison showed that the configuration with the highest overall segmentation score also most often labeled flooded roads as open. An aggregate score can miss precisely the error a responder cares about.' }
    ],
    evidence: [
      { label: 'HydraPath research page', url: 'https://sites.google.com/view/eco-sustainable/road-accessibility-during-flash-floods' },
      { label: 'University announcement and abstract', url: 'https://cse.mrt.ac.lk/achievements/slaai-icai2026-3' }
    ]
  },
  shadow: {
    question: 'How much of a wearable’s inference can happen on the device itself?',
    contribution: [
      { title: 'Train and export', text: 'A multilayer perceptron trained using WESAD was exported to C for constrained inference.' },
      { title: 'Run on the wearable', text: 'The ESP32-S3 firmware calls the exported model and publishes stress events over Bluetooth Low Energy.' },
      { title: 'Inspect on macOS', text: 'The native SwiftUI companion receives those events and stores them locally through Core Data. The project is a prototype.' }
    ],
    evidence: [
      { label: 'Team repository', url: 'https://github.com/CSE-ICE-22/Shadow' },
      { label: 'Firmware entry point', url: 'https://github.com/CSE-ICE-22/Shadow/blob/main/shadow-firmware/main/main_realtime.c' }
    ]
  },
  schemadiff: {
    question: 'How can you make schema drift visible before it turns into a migration failure?',
    contribution: [
      { title: 'Compare different sources', text: 'The Java tool compares live instances and SQL scripts across five supported engines. The same tool can be used to compare two scripts or two live databases.' },
      { title: 'Review structural differences', text: 'The output makes schema differences visible before a migration. This is the public standalone tool.' }
    ],
    evidence: [{ label: 'SchemaDiff source', url: 'https://github.com/ashiduDissanayake/SchemaDiff' }]
  },
  resumerover: {
    question: 'How do extraction and candidate evaluation fit together in one recruitment workflow?',
    contribution: [
      { title: 'Lead résumé extraction', text: 'I led the résumé parsing team, working on extraction of structured information from submitted documents.' },
      { title: 'Connect the services', text: 'I contributed to API gateway integration and containerized service wiring for the larger team platform.' }
    ],
    evidence: [{ label: 'Team repository', url: 'https://github.com/ResumeRover/Main' }, { label: 'Gateway contribution', url: 'https://github.com/ResumeRover/Main/pull/186' }]
  },
  ascon: {
    question: 'How can a hardware implementation be checked against a reproducible reference?',
    contribution: [
      { title: 'Compare the implementations', text: 'The project compares Verilog AEAD output with a Python reference using official NIST vectors.' },
      { title: 'Exercise larger inputs', text: 'I contributed to hardware integration, buffered execution, and desktop tooling for sending and verifying larger messages.' }
    ],
    evidence: [{ label: 'ASCON source and verification notes', url: 'https://github.com/ashiduDissanayake/ASCON' }, { label: 'Hardware integration changes', url: 'https://github.com/ashiduDissanayake/ASCON/pull/7' }]
  },
  telq: {
    question: 'How can telecom engineers get from an equipment question to the records they need?',
    contribution: [{ title: 'Purpose', text: 'TelQ helps SLT-Mobitel engineers look up equipment records, review radio access network performance and investigate alarms.' }],
    evidence: []
  }
};
export const cases: Detail[] = projects.map(project => ({ ...project, ...notes[project.slug] }));
