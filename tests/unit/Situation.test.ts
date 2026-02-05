import { Situation, SituationStatus, SituationSchema } from '../../src/models/Situation';

describe('Situation Model', () => {
  const validSituation: Situation = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    tenantId: '123e4567-e89b-12d3-a456-426614174001',
    type: 'shipping_desk',
    title: 'Baltic Desk - Feb 2026',
    status: SituationStatus.OPEN,
    createdAt: '2026-02-05T10:00:00Z',
    updatedAt: '2026-02-05T10:00:00Z',
    metadata: {
      region: 'baltic',
      activeCount: 42,
    },
  };

  describe('SituationSchema validation', () => {
    it('should validate a correct situation', () => {
      const result = SituationSchema.safeParse(validSituation);
      expect(result.success).toBe(true);
    });

    it('should reject invalid UUID for id', () => {
      const invalid = { ...validSituation, id: 'not-a-uuid' };
      const result = SituationSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('should reject invalid UUID for tenantId', () => {
      const invalid = { ...validSituation, tenantId: 'not-a-uuid' };
      const result = SituationSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('should reject empty title', () => {
      const invalid = { ...validSituation, title: '' };
      const result = SituationSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('should reject invalid status', () => {
      const invalid = { ...validSituation, status: 'invalid' };
      const result = SituationSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('should accept situation without metadata', () => {
      const { metadata, ...withoutMetadata } = validSituation;
      const result = SituationSchema.safeParse(withoutMetadata);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.metadata).toEqual({});
      }
    });

    it('should accept complex metadata', () => {
      const withComplexMetadata = {
        ...validSituation,
        metadata: {
          region: 'baltic',
          nested: { key: 'value' },
          array: [1, 2, 3],
          boolean: true,
        },
      };
      const result = SituationSchema.safeParse(withComplexMetadata);
      expect(result.success).toBe(true);
    });
  });

  describe('Status enum', () => {
    it('should have correct values', () => {
      expect(SituationStatus.OPEN).toBe('open');
      expect(SituationStatus.CLOSED).toBe('closed');
    });
  });
});
