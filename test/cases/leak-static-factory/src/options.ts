export class Options {
  verbose = false;
  retries = 3;
  static fromEnv() {
    return new Options();
  }
}
