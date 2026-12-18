val preferChinaMirrors = System.getenv("CI") != "true"

allprojects {
    repositories {
        if (preferChinaMirrors) {
            maven { url = uri("https://maven.aliyun.com/repository/google") }
            maven { url = uri("https://maven.aliyun.com/repository/central") }
        }
        google()
        mavenCentral()
        // The Tsinghua Flutter mirror does not currently host the engine AARs
        // for this Flutter version. Local builds try the Flutter China mirror
        // first; GitHub Actions skips it and uses the official repository.
        if (preferChinaMirrors) {
            maven {
                url = uri("https://storage.flutter-io.cn/download.flutter.io")
                content { includeGroup("io.flutter") }
            }
        }
        maven {
            url = uri("https://storage.googleapis.com/download.flutter.io")
            content { includeGroup("io.flutter") }
        }
    }
}

val newBuildDir: Directory =
    rootProject.layout.buildDirectory
        .dir("../../build")
        .get()
rootProject.layout.buildDirectory.value(newBuildDir)

subprojects {
    val newSubprojectBuildDir: Directory = newBuildDir.dir(project.name)
    project.layout.buildDirectory.value(newSubprojectBuildDir)
}
subprojects {
    project.evaluationDependsOn(":app")
}

tasks.register<Delete>("clean") {
    delete(rootProject.layout.buildDirectory)
}
