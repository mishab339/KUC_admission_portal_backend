import { BadRequestException, ConflictException, Injectable, NotFoundException, ServiceUnavailableException, StreamableFile } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { lstat, mkdir, readdir, rename, unlink } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { pipeline } from 'node:stream/promises';
import { createGzip } from 'node:zlib';

@Injectable()
export class BackupService {
  private running = false;
  private readonly archiveName = /^KU_(full|partial)_[0-9a-f-]{36}\.sql\.gz$/;

  constructor(private readonly database: DataSource) {}

  private get connection() {
    const options = this.database.options;
    if (options.type !== 'mysql' || !options.database || !/^[a-zA-Z0-9_][a-zA-Z0-9_-]*$/.test(options.database))
      throw new ServiceUnavailableException('Check the MySQL backup configuration');
    return options;
  }

  private get directory() {
    return join(homedir(), '.ku-admission-backups', String(this.connection.database));
  }

  async tables(): Promise<string[]> {
    const rows: { name: string }[] = await this.database.query(
      "SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE' ORDER BY TABLE_NAME",
    );
    return rows.map(row => row.name);
  }

  private async archive(filename: string) {
    if (!this.archiveName.test(filename))
      throw new NotFoundException('Invalid backup name');
    const path = join(this.directory, filename);
    const file = await lstat(path).catch(() => null);
    if (!file?.isFile()) throw new NotFoundException('Backup unavailable');
    return { filename, size: file.size, createdAt: file.mtime };
  }

  async list() {
    await mkdir(this.directory, { recursive: true, mode: 0o700 });
    const files = await readdir(this.directory, { withFileTypes: true });
    const backups = await Promise.all(files
      .filter(file => file.isFile() && this.archiveName.test(file.name))
      .map(file => this.archive(file.name)));
    return backups.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async create(tables?: string[]) {
    if (this.running) throw new ConflictException('A backup is already running');
    this.running = true;
    try {
      const available = await this.tables();
      if (!available.length || (tables && (!tables.length || tables.some(name =>
        !/^[a-zA-Z0-9_]+$/.test(name) || !available.includes(name)))))
        throw new BadRequestException('Select existing database tables');
      await mkdir(this.directory, { recursive: true, mode: 0o700 });
      const filename = 'KU_' + (tables ? 'partial' : 'full') + '_' + randomUUID() + '.sql.gz';
      const path = join(this.directory, filename);
      const temporary = path + '.part';
      try {
        await this.dump(temporary, tables);
        await rename(temporary, path);
      } catch {
        await unlink(temporary).catch(() => undefined);
        throw new ServiceUnavailableException('Backup failed. Check mysqldump, database privileges and disk space.');
      }
      return await this.archive(filename);
    } finally {
      this.running = false;
    }
  }

  private async dump(path: string, tables?: string[]) {
    const options = this.connection;
    const args = [
      '--no-defaults', '--no-login-paths', '--protocol=TCP',
      '--host=' + options.host, '--port=' + options.port, '--user=' + options.username,
      '--single-transaction', '--quick', '--hex-blob', '--no-tablespaces', '--set-gtid-purged=OFF',
      ...(tables ? [] : ['--routines', '--events']),
      String(options.database), ...(tables ?? []),
    ];
    // Keep database credentials out of command arguments and logs.
    const child = spawn('mysqldump', args, {
      windowsHide: true, timeout: 3600000, stdio: ['ignore', 'pipe', 'ignore'],
      env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, MYSQL_PWD: String(options.password ?? '') },
    });
    const completed = once(child, 'close');
    const compressor = createGzip();
    const output = pipeline(child.stdout, compressor, createWriteStream(path, { flags: 'wx', mode: 0o600 }));
    try {
      const [[code]] = await Promise.all([completed, output]);
      if (code !== 0 || !compressor.bytesWritten) throw new Error('Incomplete dump');
    } catch (error) {
      child.kill();
      await Promise.allSettled([completed, output]);
      throw error;
    }
  }

  async download(filename: string) {
    const archive = await this.archive(filename);
    return new StreamableFile(createReadStream(join(this.directory, filename)), {
      type: 'application/gzip', length: archive.size, disposition: 'attachment; filename="' + filename + '"',
    });
  }

  async remove(filename: string) {
    await this.archive(filename);
    await unlink(join(this.directory, filename));
  }
}
