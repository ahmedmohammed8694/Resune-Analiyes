test: applications_id_is_unique {
  explore_source: applications {
    column: total_applications {}
    column: id {}
    sorts: [applications.total_applications: desc]
    limit: 1
  }
  assert: id_is_unique {
    expression: ${applications.total_applications} = 1 ;;
  }
}
