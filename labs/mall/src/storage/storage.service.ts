import { Injectable, BadRequestException } from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';

@Injectable()
export class StorageService {
  // 生产用对象存储 + 签名 URL；这里用"本地目录 + 自生成 token"模拟签名 URL 概念
  private files = new Map<string, Buffer>();

  async upload(key: string, body: Buffer) {
    this.files.set(key, body);
  }

  async getSignedUrl(key: string, expiresIn = 3600): Promise<string> {
    const token = createHash('sha256').update(key + Date.now()).digest('hex').slice(0, 16);
    // 概念示意：真实场景是对象存储生成的有时效签名 URL
    return `/files/${key}?token=${token}&expires=${expiresIn}`;
  }

  validateImage(file: { mimetype: string; size: number }) {
    if (!file.mimetype.startsWith('image/')) {
      throw new BadRequestException('只允许图片');
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new BadRequestException('文件超过 5MB');
    }
  }
}
