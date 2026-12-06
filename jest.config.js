module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.js'],
  testPathIgnorePatterns: ['/tests/integration/'],
  collectCoverageFrom: ['src/app.js', 'src/repositories/memoryTareasRepository.js'],
  coverageThreshold: {
    global: { lines: 85, branches: 75 }
  }
};
