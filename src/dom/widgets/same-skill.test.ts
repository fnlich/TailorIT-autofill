import { describe, expect, it } from 'vitest';
import { isSameSkill } from './same-skill';

// 2026-12-17 (the owner's resume skills and Workday's chips: "Docker" beside "Docker (Software)", "Java (Programming
// Language)" beside "Java").
describe('the same skill, as a chip or a result shows it', () => {
  it('is the name with a note in brackets, or with its own abbreviation, in any case and spacing', () => {
    for (const [shown, value] of [['Java (Programming Language)', 'Java'], ['Docker (Software)', 'Docker'],
      ['Terraform (Software)', 'Terraform'], ['Jenkins (Software)', 'Jenkins'],
      ['Simple Object Access Protocol (SOAP)', 'SOAP'], ['REST (REST API)', 'REST (REST API)'],
      ['AWS (Amazon Redshift)', 'AWS (Amazon Redshift)'], ['Knowledge Sharing', 'Knowledge sharing'],
      ['Cross-Functional Collaboration', 'Cross-functional Collaboration'], ['Python (Suggested)', 'Python'],
      ['Amazon Web Services (AWS)', 'Amazon Web Services'], ['CI/CD', 'CI/CD'], ['Docker ×', 'Docker']]) {
      expect(isSameSkill(shown!, value!), `${shown} / ${value}`).toBe(true);
    }
  });

  it('is never a part of another, a near spelling, or another symbol', () => {
    for (const [shown, value] of [['JavaScript', 'Java'], ['Microsoft SQL Server', 'SQL'], ['C++', 'C'], ['C#', 'C++'],
      ['Python 3 (Programming Language)', 'Python'], ['Agile Project Management', 'Project Management'],
      ['Communication Skills (Soft Skills)', 'Communication'], ['Docker Remove', 'Docker'], ['', 'Java'],
      ['Java', '']]) {
      expect(isSameSkill(shown!, value!), `${shown} / ${value}`).toBe(false);
    }
  });
});
