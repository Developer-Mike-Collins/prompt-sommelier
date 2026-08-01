plugins {
  id("org.jetbrains.intellij") version "1.17.2"
  id("java")
}

group = "com.example"
version = "0.0.1"

repositories {
  mavenCentral()
}

intellij {
  version.set("2024.1")
  type.set("IC")
}

tasks.buildSearchableOptions { enabled = false }
