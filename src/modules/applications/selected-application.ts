import { Query } from '@nestjs/common';
import { ApiQuery } from '@nestjs/swagger';

export const SelectedApplicationId = () => Query('applicationId');

export const ApiApplicationSelection = () =>
  ApiQuery({
    name: 'applicationId',
    required: false,
    type: String,
    format: 'uuid',
    description: 'Use the ID from GET /application/mine. Required when you have multiple UG applications.',
  });
