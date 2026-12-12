import { applyDecorators, BadRequestException, Body, type PipeTransform } from '@nestjs/common';
import { ApiBody } from '@nestjs/swagger';
import { z, type ZodType } from 'zod';

class ZodPipe implements PipeTransform {
  constructor(private schema: ZodType) {}
  transform(value: unknown) {
    const r = this.schema.safeParse(value);
    if (!r.success) {
      throw new BadRequestException({ message: 'Ошибка валидации', issues: r.error.issues });
    }
    return r.data;
  }
}

/** Тело запроса, проверенное zod-схемой; схема же попадает в OpenAPI */
export function ZBody(schema: ZodType) {
  return Body(new ZodPipe(schema));
}

export function ApiZodBody(schema: ZodType) {
  return applyDecorators(ApiBody({ schema: z.toJSONSchema(schema, { io: 'input' }) as any }));
}
