import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { AppError } from './errorHandler';

/**
 * Request validation middleware factory
 */
export function validateRequest(schema: ZodSchema) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      schema.parse(req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.errors.map((err) => `${err.path.join('.')}: ${err.message}`);
        next(new AppError(400, `Validation failed: ${messages.join(', ')}`));
      } else {
        next(new AppError(400, 'Invalid request body'));
      }
    }
  };
}

/**
 * Query parameter validation
 */
export function validateQuery(schema: ZodSchema) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      schema.parse(req.query);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.errors.map((err) => `${err.path.join('.')}: ${err.message}`);
        next(new AppError(400, `Query validation failed: ${messages.join(', ')}`));
      } else {
        next(new AppError(400, 'Invalid query parameters'));
      }
    }
  };
}
