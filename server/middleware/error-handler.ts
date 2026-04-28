import type { ErrorRequestHandler } from 'express'
import { HttpError } from '../errors/http-error'

export const errorHandler: ErrorRequestHandler = (error, _request, response, next) => {
  void next

  if (error instanceof HttpError) {
    response.status(error.status).json({
      success: false,
      errorCode: error.errorCode,
      message: error.message,
    })
    return
  }

  const message =
    error instanceof Error ? error.message : '服务暂时不可用，请稍后再试。'
  const status = message.includes('不存在') ? 404 : 400

  response.status(status).json({
    success: false,
    errorCode: status === 404 ? 'NOT_FOUND' : 'BAD_REQUEST',
    message,
  })
}
