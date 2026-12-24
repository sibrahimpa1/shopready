/** Fictional people for the demo cohort. */
export type Role = "learner" | "instructor";
export interface User {
  id: string;
  name: string;
  role: Role;
}

export const roster: User[] = [
  { id: "j-alvarez", name: "J. Alvarez", role: "instructor" },
  { id: "r-okafor", name: "R. Okafor", role: "instructor" },
  { id: "amara", name: "Amara Diallo", role: "learner" },
  { id: "ben", name: "Ben Kowalski", role: "learner" },
  { id: "chloe", name: "Chloe Tran", role: "learner" },
  { id: "dev", name: "Dev Sandhu", role: "learner" },
  { id: "elena", name: "Elena Petrov", role: "learner" },
  { id: "finn", name: "Finn Murphy", role: "learner" },
  { id: "grace", name: "Grace Obi", role: "learner" },
  { id: "hassan", name: "Hassan Nouri", role: "learner" },
  { id: "isla", name: "Isla Fraser", role: "learner" },
  { id: "jonah", name: "Jonah Reid", role: "learner" },
  { id: "kim", name: "Kim Nguyen", role: "learner" },
  { id: "luca", name: "Luca Moretti", role: "learner" },
];

export const DEFAULT_LEARNER = "kim";
export const DEFAULT_INSTRUCTOR = "j-alvarez";
