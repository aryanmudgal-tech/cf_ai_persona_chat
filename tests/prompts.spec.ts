/**
 * Tests for persona prompts and configuration
 */

import { describe, it, expect } from 'vitest';
import { PERSONAS, getPersona, listPersonas, isValidPersona } from '../src/personas';

describe('Persona Registry', () => {
  it('should have all required personas', () => {
    expect(PERSONAS).toBeDefined();
    expect(PERSONAS.lincoln).toBeDefined();
    expect(PERSONAS.churchill).toBeDefined();
    expect(PERSONAS.marie_curie).toBeDefined();
    expect(PERSONAS.cleopatra).toBeDefined();
  });

  it('should return persona by ID', () => {
    const lincoln = getPersona('lincoln');
    expect(lincoln).toBeDefined();
    expect(lincoln?.displayName).toBe('Abraham Lincoln');
    expect(lincoln?.yearLimit).toBe(1865);
  });

  it('should return null for invalid persona', () => {
    const invalid = getPersona('invalid-persona');
    expect(invalid).toBeNull();
  });

  it('should list all personas', () => {
    const list = listPersonas();
    expect(list).toHaveLength(4);
    expect(list[0]).toHaveProperty('id');
    expect(list[0]).toHaveProperty('displayName');
    expect(list[0]).toHaveProperty('description');
    expect(list[0]).toHaveProperty('yearLimit');
  });

  it('should validate persona IDs', () => {
    expect(isValidPersona('lincoln')).toBe(true);
    expect(isValidPersona('churchill')).toBe(true);
    expect(isValidPersona('invalid')).toBe(false);
  });
});

describe('System Prompts', () => {
  it('should have system prompts for all personas', () => {
    Object.values(PERSONAS).forEach((persona) => {
      expect(persona.systemPrompt).toBeDefined();
      expect(persona.systemPrompt.length).toBeGreaterThan(100);
    });
  });

  it('should include knowledge cutoff in all prompts', () => {
    Object.values(PERSONAS).forEach((persona) => {
      expect(
        persona.systemPrompt.toLowerCase().includes('knowledge cutoff') ||
        persona.systemPrompt.toLowerCase().includes('cutoff')
      ).toBe(true);
    });
  });

  it('should enforce historical constraints in prompts', () => {
    Object.values(PERSONAS).forEach((persona) => {
      // Check that prompts mention "not reference" or "must not" or "avoid"
      const hasConstraint = 
        persona.systemPrompt.includes('must not') ||
        persona.systemPrompt.includes('not reference') ||
        persona.systemPrompt.includes('Avoid');
      expect(hasConstraint).toBe(true);
    });
  });

  it('should define areas of knowledge', () => {
    Object.values(PERSONAS).forEach((persona) => {
      expect(
        persona.systemPrompt.includes('areas of knowledge') ||
        persona.systemPrompt.includes('areas of expertise') ||
        persona.systemPrompt.includes('expertise include')
      ).toBe(true);
    });
  });
});

describe('Persona Metadata', () => {
  it('should have valid year limits', () => {
    expect(PERSONAS.lincoln.yearLimit).toBe(1865);
    expect(PERSONAS.churchill.yearLimit).toBe(1965);
    expect(PERSONAS.marie_curie.yearLimit).toBe(1934);
    expect(PERSONAS.cleopatra.yearLimit).toBe(-30); // BC
  });

  it('should have descriptions for all personas', () => {
    Object.values(PERSONAS).forEach((persona) => {
      expect(persona.description).toBeDefined();
      expect(persona.description.length).toBeGreaterThan(10);
    });
  });

  it('should have consistent ID format', () => {
    Object.entries(PERSONAS).forEach(([key, persona]) => {
      expect(persona.id).toBe(key);
      expect(persona.id).toMatch(/^[a-z_]+$/); // lowercase with underscores only
    });
  });
});

describe('Prompt Engineering', () => {
  it('Lincoln prompt should mention 19th century style', () => {
    const lincoln = PERSONAS.lincoln;
    expect(lincoln.systemPrompt.toLowerCase().includes('19th-century')).toBe(true);
  });

  it('Churchill prompt should mention wit and eloquence', () => {
    const churchill = PERSONAS.churchill;
    const prompt = churchill.systemPrompt.toLowerCase();
    expect(prompt.includes('wit') || prompt.includes('eloquen')).toBe(true);
  });

  it('Marie Curie prompt should mention scientific precision', () => {
    const curie = PERSONAS.marie_curie;
    expect(curie.systemPrompt.toLowerCase().includes('scientific')).toBe(true);
  });

  it('Cleopatra prompt should mention regal authority', () => {
    const cleopatra = PERSONAS.cleopatra;
    expect(cleopatra.systemPrompt.toLowerCase().includes('regal')).toBe(true);
  });
});

