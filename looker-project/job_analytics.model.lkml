connection: "@{CONNECTION_NAME}"

include: "/views/raw/*.view.lkml"
include: "/views/refined/*.view.lkml"
include: "/explores/*.explore.lkml"
include: "/dashboards/*.dashboard.lookml"
include: "/tests/*.test.lkml"

datagroup: job_analytics_hourly {
  max_cache_age: "1 hour"
  sql_trigger: SELECT MAX(updated_at) FROM applications ;;
}

persist_with: job_analytics_hourly
