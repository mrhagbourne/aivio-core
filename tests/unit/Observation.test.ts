import {
  Observation,
  ObservationSourceType,
  ObservationSchema,
} from '../../src/models/Observation';

describe('Observation Model', () => {
  const validObservation: Observation = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    tenantId: '123e4567-e89b-12d3-a456-426614174001',
    situationId: '123e4567-e89b-12d3-a456-426614174002',
    sourceType: ObservationSourceType.EMAIL,
    sourceRef: 'email-id-12345',
    timestamp: '2026-02-05T10:00:00Z',
    rawText: 'MV BALTIC STAR open Hamburg 15-18 Feb for spot fixtures',
    rawPayload: {
      from: 'broker@example.com',
      subject: 'Vessel availability',
    },
    attachments: ['gs://bucket/file1.pdf'],
    hash: 'abc123def456',
    createdAt: '2026-02-05T10:01:00Z',
  };

  describe('ObservationSchema validation', () => {
    it('should validate a correct observation', () => {
      const result = ObservationSchema.safeParse(validObservation);
      expect(result.success).toBe(true);
    });

    it('should reject invalid UUID for id', () => {
      const invalid = { ...validObservation, id: 'not-a-uuid' };
      const result = ObservationSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('should reject invalid sourceType', () => {
      const invalid = { ...validObservation, sourceType: 'invalid' };
      const result = ObservationSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('should accept observation without rawPayload', () => {
      const { rawPayload, ...withoutPayload } = validObservation;
      const result = ObservationSchema.safeParse(withoutPayload);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.rawPayload).toEqual({});
      }
    });

    it('should accept observation without attachments', () => {
      const { attachments, ...withoutAttachments } = validObservation;
      const result = ObservationSchema.safeParse(withoutAttachments);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.attachments).toEqual([]);
      }
    });
  });

  describe('SourceType enum', () => {
    it('should have all required source types', () => {
      expect(ObservationSourceType.EMAIL).toBe('email');
      expect(ObservationSourceType.MANUAL).toBe('manual');
      expect(ObservationSourceType.API).toBe('api');
      expect(ObservationSourceType.WEBHOOK).toBe('webhook');
      expect(ObservationSourceType.FILE_UPLOAD).toBe('file_upload');
      expect(ObservationSourceType.SYSTEM).toBe('system');
    });
  });
});
