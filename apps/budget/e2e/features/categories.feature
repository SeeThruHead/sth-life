Feature: Categories
  Category groups and categories are where money is assigned. A new one starts with nothing assigned,
  no activity and nothing available, and is kept on the phone and on the server.

  Scenario: Adding a category group and a category
    Given I have a budget
    When I add the category group "Bills"
    And I add the category "Rent" to "Bills"
    Then "Rent" in "Bills" has "$0.00" assigned, "$0.00" activity and "$0.00" available
    And the server stores the phone's "v1.GroupAdded"
    And the server stores the phone's "v1.CategoryAdded"
    When I reload the page
    Then "Rent" in "Bills" has "$0.00" assigned, "$0.00" activity and "$0.00" available

  Scenario: A category needs a name
    Given I have a budget
    When I add the category group "Bills"
    And I add the category "" to "Bills"
    Then I see "Enter a name"
