export type Course = {
  id: string;
  owner: string;
  name: string;
  code: string | null;
  description: string | null;
  sourceName: string;
  createdAt: string;
  extractedSummary: string;
  preview: string;
  contents: string[];
  evaluations: string[];
  gradeCalculation: string | null;
  bibliography: string[];
};
